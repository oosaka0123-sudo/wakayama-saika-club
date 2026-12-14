<?php
declare(strict_types=1);
ini_set('display_errors', '0');
// Dedicated contact endpoint; never load LINE API files.
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Vary: Origin');
function respond(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($origin !== 'https://oosaka0123-sudo.github.io' && $origin !== 'https://saika.rss7.net' && !($origin === '' && $method === 'GET')) {
    respond(403, ['ok'=>false]);
}
if ($origin !== '') { header('Access-Control-Allow-Origin: '.$origin); }
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if (!in_array($method, ['GET','POST'], true)) { respond(405,['ok'=>false]); }
// Configuration lives outside the saika public directory, not in Git.
$configPath = dirname(__DIR__, 2).'/wsc-contact-private/config.php';
$config = is_file($configPath) ? require $configPath : [];
if (!is_array($config)) { $config = []; }
$to = $config['to'] ?? '';
$from = $config['from'] ?? '';
$secret = $config['rate_key'] ?? '';
function validAddress($s): bool {
    return is_string($s) && strlen($s)<=160 && !preg_match('/[\r\n\x00]/',$s) && filter_var($s,FILTER_VALIDATE_EMAIL)!==false;
}
$ready = ($config['enabled'] ?? false) === true && validAddress($to) && validAddress($from)
    && is_string($secret) && strlen($secret)>=32 && function_exists('mb_send_mail') && function_exists('mb_strlen')
    && is_writable(dirname($configPath));
if (!$ready) { respond(503,['ok'=>false,'ready'=>false]); }
if ($method === 'GET') { respond(200,['ok'=>true,'ready'=>true]); }
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') { respond(415,['ok'=>false]); }
if (isset($_SERVER['CONTENT_LENGTH']) && (int)$_SERVER['CONTENT_LENGTH'] > 20000) { respond(413,['ok'=>false]); }
$raw = file_get_contents('php://input', false, null, 0, 20001);
if ($raw === false || strlen($raw)>20000) { respond(413,['ok'=>false]); }
$data = json_decode($raw,true);
if (!is_array($data)) { respond(400,['ok'=>false]); }
foreach (['name','email','category','message','privacy_consent','_gotcha'] as $key) {
    if (!isset($data[$key]) || !is_string($data[$key])) { respond(400,['ok'=>false]); }
}
$name=trim($data['name']); $email=trim($data['email']); $category=$data['category']; $message=trim($data['message']);
if ($data['_gotcha']!=='' || $data['privacy_consent']!=='同意する' ||
    !mb_check_encoding($name.$email.$category.$message,'UTF-8') ||
    mb_strlen($name,'UTF-8')<1 || mb_strlen($name,'UTF-8')>80 || preg_match('/[\x00-\x1f\x7f]/',$name) ||
    !validAddress($email) || !in_array($category,['入会について','活動について','その他'],true) ||
    mb_strlen($message,'UTF-8')<10 || mb_strlen($message,'UTF-8')>3000 || strpos($message,"\0")!==false) {
    respond(422,['ok'=>false]);
}
// One locked shared counter; no message content or email addresses retained.
$ip = hash_hmac('sha256',$_SERVER['REMOTE_ADDR'] ?? 'unknown',$secret);
$fp = fopen(dirname($configPath).'/rate.json','c+');
if (!$fp || !flock($fp,LOCK_EX)) { respond(503,['ok'=>false]); }
$state=json_decode(stream_get_contents($fp),true);
if (!is_array($state)) { $state=[]; }
$hour=gmdate('Y-m-d-H');
if (($state['hour']??'')!==$hour) { $state=['hour'=>$hour,'total'=>0,'ips'=>[]]; }
if (($state['total']??0)>=30 || ($state['ips'][$ip]??0)>=3) {
    flock($fp,LOCK_UN); fclose($fp); respond(429,['ok'=>false]);
}
$state['total']++; $state['ips'][$ip]=($state['ips'][$ip]??0)+1;
rewind($fp);
$encoded=json_encode($state);
$written=ftruncate($fp,0) && fwrite($fp,$encoded)===strlen($encoded) && fflush($fp);
flock($fp,LOCK_UN); fclose($fp);
if (!$written) { respond(503,['ok'=>false]); }
mb_language('Japanese'); mb_internal_encoding('UTF-8');
$body="和歌山雑賀クラブ お問い合わせ\n\nお名前: ".$name."\n返信先: ".$email."\n種別: ".$category."\n\n".$message."\n";
$headers="From: ".$from."\r\nReply-To: ".$email;
if (!mb_send_mail($to,'【和歌山雑賀クラブ】お問い合わせ',$body,$headers)) {
    respond(503,['ok'=>false]);
}
respond(200,['ok'=>true]);
