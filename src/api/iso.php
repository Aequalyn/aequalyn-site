<?php
// The newest Aequalyn ISO, as one file on this host.
//
//   GET  /iso/latest          (.htaccess sends it here) the ISO in /iso/, or GitHub's newest
//                             release while this host has none
//   GET  /iso/latest.sha256   its checksum
//   POST /api/iso.php?op=...  how it gets here: tools/host-iso.py, run by GitHub Actions, sends it
//                             in chunks small enough for any web server
//     op=status  name, size, sha256           how much of it is here already; clears other leftovers
//     op=append  name, size, sha256, offset   the body goes on at offset, which must be the end
//     op=check   name, size, sha256; body "offset length"   that range's SHA-256, as it lies on the disk
//     op=finish  name, size, sha256           the ISO goes live and the one before it is removed
//     op=reset   name, size, sha256           throws the unfinished upload away
//
// Each POST is signed: X-Aequalyn-Time, and X-Aequalyn-Signature, the hex HMAC-SHA256 of
// "iso\ntime\nquery string\nsha256(body)" with config.php's deploy_key, good for WINDOW seconds.
// It can only ever write ISOs of that one name into /iso/. An unfinished upload is a hidden file,
// which .htaccess never serves. Without a deploy_key a POST answers "not found".
declare(strict_types=1);
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_CHUNK = 8 * 1024 * 1024;
const MAX_RANGE = 512 * 1024 * 1024;
const MAX_ISO = 12 * 1024 * 1024 * 1024;
const WINDOW = 600;
const NAME = '/^aequalyn-(\d{1,4}(?:\.\d{1,4}){3})-x86_64\.iso$/D';
const RELEASES = 'https://github.com/Aequalyn/aequalyn-iso/releases/latest';

function done(int $code, array $body): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}

$dir = dirname(__DIR__) . '/iso';
$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET' || $method === 'HEAD') {
    $now = json_decode((string) @file_get_contents($dir . '/latest.json'), true);
    $name = is_array($now) ? (string) ($now['name'] ?? '') : '';
    $here = preg_match(NAME, $name) && is_file("$dir/$name");
    $sum = ($_GET['what'] ?? '') === 'sha256' ? '.sha256' : '';
    header('Location: ' . ($here ? "/iso/$name$sum" : RELEASES), true, 302);
    exit;
}

$cfg = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
$key = is_array($cfg) ? trim((string) ($cfg['deploy_key'] ?? '')) : '';
if (strlen($key) < 32) done(404, ['error' => 'not found']);
if ($method !== 'POST') done(405, ['error' => 'method']);

$ts = (string) ($_SERVER['HTTP_X_AEQUALYN_TIME'] ?? '');
$sig = strtolower((string) ($_SERVER['HTTP_X_AEQUALYN_SIGNATURE'] ?? ''));
if (!preg_match('/^\d{9,11}$/D', $ts) || !preg_match('/^[0-9a-f]{64}$/D', $sig)) done(403, ['error' => 'signature']);
if (abs(time() - (int) $ts) > WINDOW) done(403, ['error' => 'time']);
$len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($len < 0 || $len > MAX_CHUNK) done(413, ['error' => 'size']);
$body = (string) file_get_contents('php://input', false, null, 0, MAX_CHUNK + 1);
if (strlen($body) !== $len) done(400, ['error' => 'body']);
$expect = hash_hmac('sha256', "iso\n$ts\n" . ($_SERVER['QUERY_STRING'] ?? '') . "\n" . hash('sha256', $body), $key);
if (!hash_equals($expect, $sig)) done(403, ['error' => 'signature']);

$arg = fn(string $k): string => is_string($_GET[$k] ?? null) ? $_GET[$k] : '';
$num = function (string $k) use ($arg): int {
    if (!preg_match('/^\d{1,14}$/D', $arg($k))) done(400, ['error' => $k]);
    return (int) $arg($k);
};
$op = $arg('op');
$name = $arg('name');
$sha = $arg('sha256');
$size = $num('size');
if (!preg_match(NAME, $name, $m)) done(400, ['error' => 'name']);
if (!preg_match('/^[0-9a-f]{64}$/D', $sha)) done(400, ['error' => 'sha256']);
if ($size < 1 || $size > MAX_ISO) done(400, ['error' => 'size']);

if (!is_dir($dir) && !mkdir($dir, 0755, true)) done(500, ['error' => 'mkdir']);
// one request at a time
$lock = fopen($dir . '/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) done(500, ['error' => 'lock']);
// named after the checksum too: a chunk never lands in another build's upload
$part = "$dir/.part-" . substr($sha, 0, 16) . "-$name";
$have = is_file($part) ? (int) filesize($part) : 0;

switch ($op) {
case 'status':
    foreach (glob("$dir/.part-*") ?: [] as $f) if ($f !== $part) @unlink($f);
    $now = json_decode((string) @file_get_contents("$dir/latest.json"), true);
    $live = is_array($now) && ($now['sha256'] ?? '') === $sha && ($now['name'] ?? '') === $name
        && is_file("$dir/$name") && filesize("$dir/$name") === $size;
    done(200, ['ok' => true, 'have' => $have, 'live' => $live]);

case 'append':
    if ($num('offset') !== $have) done(409, ['error' => 'offset', 'have' => $have]);
    if ($len < 1 || $have + $len > $size) done(400, ['error' => 'length']);
    $f = fopen($part, 'ab');
    $n = $f ? fwrite($f, $body) : false;
    $good = $f && fflush($f) && $n === $len;
    if ($f && !$good) ftruncate($f, $have);   // a full disk: back to the last whole chunk
    if ($f) fclose($f);
    if (!$good) done(507, ['error' => 'write', 'have' => $have]);
    done(200, ['ok' => true, 'have' => $have + $len]);

case 'check':
    if (!preg_match('/^(\d{1,14}) (\d{1,14})$/D', $body, $r)) done(400, ['error' => 'range']);
    $offset = (int) $r[1];
    $want = (int) $r[2];
    @set_time_limit(170);
    if ($want < 1 || $want > MAX_RANGE || $offset + $want > $have) done(400, ['error' => 'range']);
    $f = fopen($part, 'rb');
    $h = hash_init('sha256');
    if (!$f || fseek($f, $offset) !== 0 || hash_update_stream($h, $f, $want) !== $want) done(500, ['error' => 'read']);
    done(200, ['ok' => true, 'sha256' => hash_final($h)]);

case 'reset':
    if (is_file($part) && !unlink($part)) done(500, ['error' => 'unlink']);
    done(200, ['ok' => true, 'have' => 0]);

case 'finish':
    if ($have !== $size) done(409, ['error' => 'unfinished', 'have' => $have]);
    @chmod($part, 0644);
    $info = ['version' => $m[1], 'name' => $name, 'size' => $size, 'sha256' => $sha, 'date' => gmdate('Y-m-d')];
    // the ISO first, then what points at it, and only then the old ones go
    if (!rename($part, "$dir/$name")) done(500, ['error' => 'rename']);
    if (file_put_contents("$dir/$name.sha256", "$sha  $name\n") === false
        || file_put_contents("$dir/.latest.tmp", json_encode($info, JSON_UNESCAPED_SLASHES)) === false
        || !rename("$dir/.latest.tmp", "$dir/latest.json")) done(500, ['error' => 'latest']);
    $removed = [];
    foreach (scandir($dir) ?: [] as $f) {
        $iso = preg_replace('/\.sha256$/D', '', $f);
        if ($iso !== $name && preg_match(NAME, $iso) && @unlink("$dir/$f")) $removed[] = $f;
    }
    done(200, ['ok' => true, 'live' => true, 'removed' => $removed]);
}
done(400, ['error' => 'op']);
