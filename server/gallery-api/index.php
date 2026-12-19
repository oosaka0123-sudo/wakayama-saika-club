<?php
declare(strict_types=1);

// Deploy to saika/public/gallery-api/index.php only. The storage and password
// hash must remain outside the site's document root; there is no default login.
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
const PUBLIC_SITE = 'https://oosaka0123-sudo.github.io/wakayama-saika-club/gallery/';
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 16000000;
const MAX_RECORDS = 500;
const MAX_STORED_BYTES = 250 * 1024 * 1024;

$private = dirname(__DIR__, 2) . '/wsc-gallery-private';
$configPath = $private . '/config.php';
$isPublic = isset($_GET['list']) || isset($_GET['image']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function esc(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function jsonResponse(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}
function records(string $dir): array {
    $path = $dir . '/gallery.json';
    if (!file_exists($path)) return [];
    $result = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($result)) throw new RuntimeException('Invalid gallery file');
    return $result;
}
function saveJson(string $dir, string $name, array $data): void {
    $tmp = tempnam($dir, 'tmp-');
    if ($tmp === false) throw new RuntimeException('Storage unavailable');
    try {
        $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        if (file_put_contents($tmp, $json) !== strlen($json) || !rename($tmp, $dir . '/' . $name)) {
            throw new RuntimeException('Storage unavailable');
        }
    } finally {
        if (is_file($tmp)) @unlink($tmp);
    }
}
function locked(string $dir, callable $callback) {
    $lock = fopen($dir . '/gallery.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Storage unavailable');
    try { return $callback(); }
    finally { flock($lock, LOCK_UN); fclose($lock); }
}
function validId($id): bool { return is_string($id) && preg_match('/\A[a-f0-9]{32}\z/D', $id) === 1; }
function redirectAdmin(): void {
    header('Location: index.php', true, 303);
    exit;
}
function errorPage(string $message, int $status): void {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="ja"><meta charset="utf-8"><title>写真管理</title><p>' . esc($message) . '</p><a href="index.php">戻る</a></html>';
    exit;
}
function loginAllowed(string $dir, string $hash, string $password): bool {
    // Hold the lock across the password check, preventing parallel bypass.
    return locked($dir, function () use ($dir, $hash, $password): bool {
        $path = $dir . '/attempts.json';
        $attempts = is_file($path) ? json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR) : [];
        if (!is_array($attempts)) throw new RuntimeException('Invalid login data');
        $now = time();
        $attempts = array_values(array_filter($attempts, static fn($a) => is_array($a) && ($a['at'] ?? 0) > $now - 900));
        $ip = hash_hmac('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? ''), $hash);
        $mine = count(array_filter($attempts, static fn($a) => ($a['ip'] ?? '') === $ip));
        if ($mine >= 5 || count($attempts) >= 60) return false;
        if (strlen($password) <= 256 && password_verify($password, $hash)) {
            saveJson($dir, 'attempts.json', array_values(array_filter($attempts, static fn($a) => ($a['ip'] ?? '') !== $ip)));
            return true;
        }
        $attempts[] = ['ip' => $ip, 'at' => $now];
        saveJson($dir, 'attempts.json', $attempts);
        return false;
    });
}
function convertPhoto(array $file, string $target): void {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK ||
        !is_string($file['tmp_name'] ?? null) || !is_uploaded_file($file['tmp_name']) ||
        !is_int($file['size'] ?? null) || $file['size'] < 1 || $file['size'] > MAX_BYTES) {
        throw new DomainException('10MB以下の写真を1枚選んでください。');
    }
    $path = $file['tmp_name'];
    $info = @getimagesize($path);
    if (!$info || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > MAX_PIXELS) {
        throw new DomainException('画像が大きすぎるか、読み込めません。16メガピクセル以下の写真を選んでください。');
    }
    $readers = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'];
    $reader = $readers[$info[2]] ?? '';
    if (!$reader || !function_exists($reader)) throw new DomainException('JPEG・PNG・WebPの写真を選んでください。');
    $im = @$reader($path);
    if ($im === false) throw new DomainException('画像を読み込めませんでした。');
    try {
        if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $exif = @exif_read_data($path, 'IFD0');
            $orientation = (int) ($exif['Orientation'] ?? 1);
            if (in_array($orientation, [2, 4, 5, 7], true)) imageflip($im, in_array($orientation, [2, 5, 7], true) ? IMG_FLIP_HORIZONTAL : IMG_FLIP_VERTICAL);
            $angle = [3 => 180, 5 => 90, 6 => -90, 7 => -90, 8 => 90][$orientation] ?? 0;
            if ($angle !== 0) {
                $rotated = imagerotate($im, $angle, 0);
                if ($rotated === false) throw new DomainException('写真の向きを調整できませんでした。');
                imagedestroy($im); $im = $rotated;
            }
        }
        $w = imagesx($im); $h = imagesy($im);
        $scale = min(1, 1600 / max($w, $h));
        $nw = max(1, (int) round($w * $scale)); $nh = max(1, (int) round($h * $scale));
        $out = imagecreatetruecolor($nw, $nh);
        if ($out === false) throw new RuntimeException('Image allocation failed');
        try {
            imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
            if (!imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h) || !imagejpeg($out, $target, 84)) {
                throw new RuntimeException('Image conversion failed');
            }
        } finally { imagedestroy($out); }
    } finally { imagedestroy($im); }
}

try {
    if (!is_file($configPath) || !is_writable($private) || !is_file($private . '/.htaccess') || !function_exists('imagecreatefromjpeg') || !function_exists('mb_strlen')) {
        if ($isPublic) jsonResponse(['ok' => false, 'ready' => false], 503);
        errorPage('写真管理は準備中です。', 503);
    }
    $config = require $configPath;
    $hash = is_array($config) ? ($config['password_hash'] ?? '') : '';
    if (!is_string($hash) || empty(password_get_info($hash)['algo'])) {
        if ($isPublic) jsonResponse(['ok' => false, 'ready' => false], 503);
        errorPage('写真管理は準備中です。', 503);
    }

    if ($isPublic) {
        if ($method !== 'GET') jsonResponse(['ok' => false], 405);
        $all = records($private);
        if (isset($_GET['image'])) {
            $id = $_GET['image'];
            $file = validId($id) ? $private . '/' . $id . '.jpg' : '';
            if (!$file || !isset($all[$id]) || empty($all[$id]['published']) || !is_file($file)) {
                http_response_code(404); exit;
            }
            header('Content-Type: image/jpeg');
            header('Content-Length: ' . filesize($file));
            header('Content-Disposition: inline; filename="photo.jpg"');
            readfile($file); exit;
        }
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin === 'https://oosaka0123-sudo.github.io' || $origin === 'https://saika.rss7.net') header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        $photos = [];
        foreach ($all as $id => $row) {
            if (validId($id) && !empty($row['published']) && is_file($private . '/' . $id . '.jpg')) {
                $photos[] = ['id' => $id, 'title' => (string) $row['title']];
            }
        }
        jsonResponse(['ok' => true, 'ready' => true, 'photos' => array_reverse($photos)]);
    }

    if (!in_array($method, ['GET', 'POST'], true)) errorPage('操作できません。', 405);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('WSCGALLERY');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/gallery-api/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
    $now = time();
    $logged = isset($_SESSION['login_at'], $_SESSION['hash_id']) && $now - (int) $_SESSION['login_at'] < 14400 &&
        hash_equals(hash('sha256', $hash), (string) $_SESSION['hash_id']);
    if (!$logged) unset($_SESSION['login_at'], $_SESSION['hash_id']);
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    $csrf = (string) $_SESSION['csrf'];
    if ($method === 'POST') {
        if (!is_string($_POST['csrf'] ?? null) || !hash_equals($csrf, $_POST['csrf'])) errorPage('操作が無効になりました。再度お試しください。', 403);
        $action = $_POST['action'] ?? '';
        if ($action === 'login' && !$logged) {
            if (is_string($_POST['password'] ?? null) && loginAllowed($private, $hash, $_POST['password'])) {
                session_regenerate_id(true);
                $_SESSION['login_at'] = $now;
                $_SESSION['hash_id'] = hash('sha256', $hash);
                $_SESSION['csrf'] = bin2hex(random_bytes(32));
            } else $_SESSION['notice'] = '合言葉が違うか、試行回数が多すぎます。しばらく待ってからお試しください。';
            redirectAdmin();
        }
        if (!$logged) errorPage('ログインしてください。', 403);
        if ($action === 'logout') {
            $_SESSION = [];
            session_destroy();
            redirectAdmin();
        }
        try {
            if ($action === 'upload') {
                $title = $_POST['title'] ?? '';
                if (!is_string($title) || !mb_check_encoding($title, 'UTF-8') || mb_strlen($title, 'UTF-8') > 80 || ($_POST['consent'] ?? '') !== 'yes') {
                    throw new DomainException('説明は80文字以内にし、公開の確認にチェックしてください。');
                }
                if (!is_array($_FILES['photo'] ?? null)) throw new DomainException('写真を選んでください。');
                $title = trim($title) ?: 'クラブの活動写真';
                locked($private, function () use ($private, $title) {
                    $all = records($private);
                    if (count($all) >= MAX_RECORDS) throw new DomainException('保存上限に達しました。サイト管理者にご相談ください。');
                    $bytes = 0;
                    foreach (glob($private . '/*.jpg') ?: [] as $f) $bytes += (int) filesize($f);
                    if ($bytes > MAX_STORED_BYTES - MAX_BYTES) throw new DomainException('保存容量の上限に達しました。サイト管理者にご相談ください。');
                    $id = bin2hex(random_bytes(16));
                    $target = $private . '/' . $id . '.jpg';
                    try {
                        convertPhoto($_FILES['photo'], $target);
                        $all[$id] = ['title' => $title, 'published' => true, 'date' => date('Y-m-d')];
                        saveJson($private, 'gallery.json', $all);
                    } catch (Throwable $error) {
                        if (is_file($target)) @unlink($target);
                        throw $error;
                    }
                });
                $_SESSION['notice'] = '写真を公開しました。フォトギャラリーでご確認ください。';
            } elseif ($action === 'hide' || $action === 'restore') {
                $id = $_POST['id'] ?? '';
                if (!validId($id)) throw new DomainException('写真が見つかりません。');
                locked($private, function () use ($private, $id, $action) {
                    $all = records($private);
                    if (!isset($all[$id]) || !is_file($private . '/' . $id . '.jpg')) throw new DomainException('写真が見つかりません。');
                    $all[$id]['published'] = $action === 'restore';
                    saveJson($private, 'gallery.json', $all);
                });
                $_SESSION['notice'] = $action === 'hide' ? '写真を非公開にしました（保存はされています）。' : '写真を再公開しました。';
            } else errorPage('不明な操作です。', 400);
        } catch (DomainException $error) {
            $_SESSION['notice'] = $error->getMessage();
        }
        redirectAdmin();
    }
    $notice = (string) ($_SESSION['notice'] ?? '');
    unset($_SESSION['notice']);
    $photos = $logged ? array_reverse(records($private), true) : [];
} catch (Throwable $error) {
    error_log('WSC gallery: ' . get_class($error));
    if ($isPublic) jsonResponse(['ok' => false], 500);
    errorPage('システムエラーが発生しました。時間をおいてお試しください。', 500);
}
header('Content-Type: text/html; charset=utf-8');
?>
<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>写真管理｜和歌山雑賀クラブ</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f0f3f3;color:#102733;font:18px/1.65 system-ui,sans-serif}header{background:#092433;color:white;padding:20px 16px}header div,main{max-width:680px;margin:auto}header strong{font-size:23px}main{padding:18px 16px 60px}section{background:white;padding:20px;border-radius:12px;margin:0 0 20px;border:1px solid #d4dde1}h1{font-size:26px;margin:0 0 16px}h2{font-size:22px;margin:0 0 12px}p{margin:0 0 16px}label{display:block;font-weight:700;margin:14px 0 5px}input:not([type=checkbox]){display:block;width:100%;font:inherit;padding:12px;border:1px solid #a2b5c0;border-radius:7px;color:inherit;background:white}input[type=checkbox]{width:24px;height:24px;flex:none}label.check{display:flex;gap:10px;align-items:flex-start;font-weight:500;margin:18px 0}button,.button{display:block;width:100%;padding:14px 12px;border:0;border-radius:8px;background:#0d5068;color:white;font:700 18px/1.4 system-ui,sans-serif;cursor:pointer;text-align:center;text-decoration:none}.secondary{background:#e5eef1;color:#123646;border:1px solid #c3d6de}.notice{padding:14px;background:#e3f1ee;border-left:4px solid #126c54;margin-bottom:16px}small{display:block;color:#4b6470;font-size:14px}.item{display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid #dae2e5}.item img{width:90px;height:75px;object-fit:cover;border-radius:5px}.item div{flex:1;min-width:0;overflow-wrap:anywhere}.item form{flex:none}.item button{font-size:15px;width:auto;padding:12px}.muted{color:#536775}.footer{padding:10px 0;display:grid;gap:12px}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #e57c26;outline-offset:3px}
</style></head><body><header><div><strong>和歌山雑賀クラブ</strong><br>写真管理（担当者用）</div></header><main>
<?php if ($notice !== ''): ?><p class="notice" role="status"><?=esc($notice)?></p><?php endif; ?>
<?php if (!$logged): ?>
<section><h1>合言葉を入力</h1><p>クラブの写真を掲載する担当者専用のページです。</p>
<form method="post"><input type="hidden" name="csrf" value="<?=esc($csrf)?>"><input type="hidden" name="action" value="login"><label for="password">写真管理の合言葉</label><input type="password" id="password" name="password" autocomplete="current-password" maxlength="256" required><p></p><button>ログイン</button></form></section>
<?php else: ?>
<section><h1>写真を公開する</h1><form method="post" enctype="multipart/form-data">
<input type="hidden" name="csrf" value="<?=esc($csrf)?>"><input type="hidden" name="action" value="upload">
<label for="photo">1. 写真を選ぶ</label><input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required><small>1枚ずつ・10MB以下（JPEG、PNG、WebP）</small>
<label for="title">2. 写真の説明（任意）</label><input id="title" name="title" maxlength="80" placeholder="例：釣り大会の様子">
<label class="check"><input type="checkbox" name="consent" value="yes" required><span>この写真は一般公開されます。掲載する権利と、写っている方の了承を確認しました。</span></label><button>3. 写真を公開する</button></form></section>
<section><h2>追加した写真</h2><p class="muted">新しく追加した写真を非公開・再公開できます。以前からのギャラリー写真は対象外です。</p>
<?php if (!$photos): ?><p>追加した写真はありません。</p><?php endif; ?>
<?php foreach ($photos as $id => $row): ?>
<div class="item"><?php if (!empty($row['published'])): ?><img src="?image=<?=esc((string)$id)?>" loading="lazy" alt=""><?php endif; ?><div><strong><?=esc((string)$row['title'])?></strong><small><?=empty($row['published']) ? '非公開' : '公開中'?></small></div><form method="post"><input type="hidden" name="csrf" value="<?=esc($csrf)?>"><input type="hidden" name="id" value="<?=esc((string)$id)?>"><button class="secondary" name="action" value="<?=empty($row['published']) ? 'restore' : 'hide'?>"><?=empty($row['published']) ? '再公開' : '非公開'?></button></form></div>
<?php endforeach; ?></section>
<?php endif; ?>
<div class="footer"><a class="button secondary" href="<?=esc(PUBLIC_SITE)?>">公開中のフォトギャラリーを見る</a><?php if ($logged): ?><form method="post"><input type="hidden" name="csrf" value="<?=esc($csrf)?>"><button class="secondary" name="action" value="logout">ログアウト</button></form><?php endif; ?></div></main></body></html>
