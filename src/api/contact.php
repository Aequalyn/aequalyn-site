<?php
// The contact form: checks the message and mails it to the address in config.php
// (copy config.example.php to config.php on the host; it is never deployed from git).
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function reply(int $code, array $body): void { http_response_code($code); echo json_encode($body); exit; }
const PER_DAY = 50;   // messages in a day from everyone together: a flood never fills the mailbox

// The client's network: an IPv4 address as it is, an IPv6 one by its /64 (one household or
// machine is given a whole /64, so a single address there means nothing). REMOTE_ADDR only:
// X-Forwarded-For is whatever the client wants it to be.
function client_net(): string {
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $bin = @inet_pton($ip);
    if ($bin !== false && strlen($bin) === 16) return bin2hex(substr($bin, 0, 8)) . '::/64';
    return $ip;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, ['error' => 'Use the form, please.']);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')) reply(403, ['error' => 'Not from this site.']);

$cfg = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
$to = (string) ($cfg['contact_to'] ?? '');
if (!filter_var($to, FILTER_VALIDATE_EMAIL)) reply(503, ['error' => 'The contact form is not set up yet. Please open an issue on GitHub.']);

// A bot fills the hidden field; a person does not.
if (trim((string) ($_POST['website'] ?? '')) !== '') reply(200, ['ok' => true]);

$name = trim((string) ($_POST['name'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$msg = trim((string) ($_POST['message'] ?? ''));
if ($name === '' || mb_strlen($name) > 100 || preg_match('/[\r\n]/', $name)) reply(400, ['error' => 'Please give your name.']);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 200) reply(400, ['error' => 'Please give a valid email address.']);
if (mb_strlen($msg) < 5 || mb_strlen($msg) > 5000) reply(400, ['error' => 'Please write a message (up to 5000 characters).']);

// One message a minute from one network and PER_DAY from everyone, counted under one lock by
// salted hashes (no IP is kept).
$dir = __DIR__ . '/data';
@mkdir($dir, 0750, true);
if (!is_file("$dir/salt.txt")) { file_put_contents("$dir/salt.txt", bin2hex(random_bytes(32)), LOCK_EX); @chmod("$dir/salt.txt", 0640); }
$salt = trim((string) file_get_contents("$dir/salt.txt"));
$tag = substr(hash('sha256', $salt . '|contact|' . client_net()), 0, 20);
$fh = fopen("$dir/contact-rate.json", 'c+');
if (!$fh) reply(500, ['error' => 'It could not be sent. Please try again later, or open an issue on GitHub.']);
flock($fh, LOCK_EX);
$rate = json_decode((string) stream_get_contents($fh), true);
$rate = is_array($rate) ? $rate : [];
$now = time();
$today = gmdate('Y-m-d');
$day = ($rate['_day'] ?? '') === $today ? (int) ($rate['_count'] ?? 0) : 0;
$recent = array_filter(is_array($rate['recent'] ?? null) ? $rate['recent'] : [], fn($t) => $now - (int) $t < 60);
$refuse = isset($recent[$tag]) ? [429, 'One message a minute, please. Try again shortly.']
        : ($day >= PER_DAY ? [429, 'The form has had all the messages it takes today. Please try tomorrow, or open an issue on GitHub.'] : null);
if (!$refuse) { $recent[$tag] = $now; $day++; }
ftruncate($fh, 0); rewind($fh);
fwrite($fh, json_encode(['_day' => $today, '_count' => $day, 'recent' => $recent]));
fflush($fh); flock($fh, LOCK_UN); fclose($fh);
if ($refuse) reply($refuse[0], ['error' => $refuse[1]]);

// the sender: config.php's, or no-reply@ this site (the Host header is the client's: only a plain name is used)
$site = preg_replace('/^www\./', '', preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
$from = (string) ($cfg['contact_from'] ?? ('no-reply@' . (preg_match('/^[a-z0-9.-]{1,253}$/i', $site) ? $site : 'localhost')));
if (!filter_var($from, FILTER_VALIDATE_EMAIL)) reply(503, ['error' => 'The contact form is not set up yet. Please open an issue on GitHub.']);
$subject = '=?UTF-8?B?' . base64_encode('Aequalyn site: message from ' . $name) . '?=';
$body = "From: $name <$email>\n\n$msg\n";
$headers = implode("\r\n", ["From: Aequalyn site <$from>", "Reply-To: $email", 'Content-Type: text/plain; charset=UTF-8', 'MIME-Version: 1.0']);
if (!@mail($to, $subject, $body, $headers)) reply(500, ['error' => 'It could not be sent. Please try again later, or open an issue on GitHub.']);
reply(200, ['ok' => true]);
