<?php
// The deploy receiver: puts the built site in place when GitHub Actions sends it over HTTPS
// (tools/deploy-https.py), for hosts whose FTP has no encryption.
//
//   POST /api/deploy.php   body: a zip of files, one batch of the site
//     X-Aequalyn-Time:      unix time the deploy was signed
//     X-Aequalyn-Batch:     "i/n", this batch's number and how many there are
//     X-Aequalyn-Signature: hex HMAC-SHA256 of "time\nbatch\nsha256(body)" with config.php's deploy_key
//
// A batch is taken only with a valid signature, signed in the last WINDOW seconds and newer than
// the last batch taken (a recorded request can't be sent again), within the size limits. Paths
// are checked one by one; what lives only on the host (config.php, the counters' data, the ISO) is never
// written or deleted. The last batch holds .deploy-manifest.json, the list of every file of the
// site: files an earlier deploy put here and the site no longer has are then removed; nothing
// else is ever deleted. Without a deploy_key in config.php this answers "not found".
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_BODY = 8 * 1024 * 1024;     // one batch, zipped
const MAX_UNPACKED = 64 * 1024 * 1024; // one batch, unpacked
const MAX_FILES = 5000;
const WINDOW = 600;                    // seconds a signature stays good: the whole deploy

function done(int $code, array $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}
// a site path: plain names, no "." or ".." parts, no leading slash
function valid_path(string $p): bool {
    return strlen($p) <= 512 && (bool) preg_match('#^(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+$#', $p)
        && !preg_match('#(^|/)\.\.?(/|$)#', $p);
}
// what lives only on the host: never written or deleted by a deploy
function host_only(string $p): bool {
    return $p === 'api/config.php' || str_starts_with($p, 'iso/') || (bool) preg_match('#^api/data/[^/]+\.(json|txt)$#', $p)
        || str_starts_with(basename($p), '.deploy-');
}

$cfg = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
$key = is_array($cfg) ? trim((string) ($cfg['deploy_key'] ?? '')) : '';
if (strlen($key) < 32) done(404, ['error' => 'not found']);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') done(405, ['error' => 'method']);

$ts = (string) ($_SERVER['HTTP_X_AEQUALYN_TIME'] ?? '');
$batch = (string) ($_SERVER['HTTP_X_AEQUALYN_BATCH'] ?? '');
$sig = strtolower((string) ($_SERVER['HTTP_X_AEQUALYN_SIGNATURE'] ?? ''));
if (!preg_match('/^\d{9,11}$/', $ts) || !preg_match('/^([1-9]\d{0,3})\/([1-9]\d{0,3})$/', $batch, $bm)
    || (int) $bm[1] > (int) $bm[2] || !preg_match('/^[0-9a-f]{64}$/', $sig)) done(403, ['error' => 'signature']);
if (abs(time() - (int) $ts) > WINDOW) done(403, ['error' => 'time']);
$len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($len <= 0 || $len > MAX_BODY) done(413, ['error' => 'size']);

$root = dirname(__DIR__);
$data = __DIR__ . '/data';
if (!is_dir($data) && !mkdir($data, 0750, true)) done(500, ['error' => 'data folder']);

// the body, to a file in the data folder (never served), at most MAX_BODY
$tmp = $data . '/.deploy-' . bin2hex(random_bytes(8)) . '.zip';
$in = fopen('php://input', 'rb');
$out = fopen($tmp, 'wb');
$n = ($in && $out) ? stream_copy_to_stream($in, $out, MAX_BODY + 1) : false;
if ($in) fclose($in);
if ($out) fclose($out);
$cleanup = fn() => @unlink($tmp);
if ($n === false || $n !== $len) { $cleanup(); done(400, ['error' => 'body']); }

$expect = hash_hmac('sha256', $ts . "\n" . $batch . "\n" . hash_file('sha256', $tmp), $key);
if (!hash_equals($expect, $sig)) { $cleanup(); done(403, ['error' => 'signature']); }

// one deploy at a time, each batch newer than the last one taken
$lock = fopen($data . '/deploy-last.txt', 'c+');
if (!$lock) { $cleanup(); done(500, ['error' => 'lock']); }
flock($lock, LOCK_EX);
$seq = (int) $ts * 10000 + (int) $bm[1];
if ($seq <= (int) trim((string) stream_get_contents($lock))) { $cleanup(); done(409, ['error' => 'replay']); }
ftruncate($lock, 0); rewind($lock); fwrite($lock, (string) $seq); fflush($lock);

if (!class_exists('ZipArchive')) { $cleanup(); done(500, ['error' => 'PHP has no zip extension']); }
$zip = new ZipArchive();
if ($zip->open($tmp) !== true) { $cleanup(); done(400, ['error' => 'zip']); }

$files = [];
$manifest = null;
$total = 0;
for ($i = 0; $i < $zip->numFiles; $i++) {
    $st = $zip->statIndex($i);
    $name = is_array($st) ? (string) $st['name'] : '';
    if ($name === '' || str_ends_with($name, '/')) continue;              // a folder
    if ($name === '.deploy-manifest.json') { $manifest = $i; continue; }
    if (!valid_path($name)) { $zip->close(); $cleanup(); done(400, ['error' => 'path', 'path' => substr($name, 0, 200)]); }
    if (host_only($name)) continue;
    $total += (int) $st['size'];
    if ($total > MAX_UNPACKED || count($files) >= MAX_FILES) { $zip->close(); $cleanup(); done(413, ['error' => 'too big']); }
    $files[$name] = (int) $st['size'];
}

// each file to a hidden name beside it, then renamed over the old one (never half-written)
$written = 0;
foreach ($files as $name => $size) {
    $name = (string) $name;   // PHP turns a key like "2026" into a number
    $dest = $root . '/' . $name;
    $dir = dirname($dest);
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) { $zip->close(); $cleanup(); done(500, ['error' => 'mkdir', 'path' => $name]); }
    $part = $dir . '/.deploy-' . bin2hex(random_bytes(6));
    $src = $zip->getStream($name);
    $dst = fopen($part, 'wb');
    $copied = ($src && $dst) ? stream_copy_to_stream($src, $dst, $size + 1) : false;
    if ($src) fclose($src);
    if ($dst) fclose($dst);
    @chmod($part, 0644);
    if ($copied !== $size || !rename($part, $dest)) {
        @unlink($part); $zip->close(); $cleanup(); done(500, ['error' => 'write', 'path' => $name]);
    }
    $written++;
}

// the last batch: remove what an earlier deploy put here and the site no longer has
$removed = 0;
if ($manifest !== null) {
    $list = json_decode((string) $zip->getFromIndex($manifest), true);
    if (!is_array($list)) { $zip->close(); $cleanup(); done(400, ['error' => 'manifest']); }
    $now = [];
    foreach ($list as $p) if (is_string($p) && valid_path($p) && !host_only($p)) $now[$p] = true;
    $mf = $data . '/deploy-manifest.json';
    $before = json_decode((string) @file_get_contents($mf), true);
    foreach (is_array($before) ? $before : [] as $p) {
        if (!is_string($p) || isset($now[$p]) || !valid_path($p) || host_only($p)) continue;
        if (is_file($root . '/' . $p) && @unlink($root . '/' . $p)) $removed++;
    }
    file_put_contents($mf, json_encode(array_map('strval', array_keys($now)), JSON_UNESCAPED_SLASHES), LOCK_EX);
}
$zip->close();
$cleanup();
flock($lock, LOCK_UN);
fclose($lock);
done(200, ['ok' => true, 'batch' => $batch, 'written' => $written, 'removed' => $removed]);
