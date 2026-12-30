<?php
declare(strict_types=1);

/*
 * Vemaro – CSRF-Token-Generator (ausschließlich Kontaktformular)
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo json_encode(['error' => 'Method not allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

$form = trim((string) ($_GET['form'] ?? 'contact'));
if ($form !== 'contact') {
    http_response_code(400);
    echo json_encode(['error' => 'Unsupported form'], JSON_UNESCAPED_UNICODE);
    exit;
}

$isHttps = (
    (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') ||
    (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) ||
    (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https')
);

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'secure'   => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$token = bin2hex(random_bytes(32));
$_SESSION['csrf_token_contact'] = $token;
$_SESSION['csrf_token_contact_ts'] = time();

echo json_encode(['token' => $token], JSON_UNESCAPED_UNICODE);
