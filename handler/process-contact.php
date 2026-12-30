<?php
declare(strict_types=1);

/*
 * Vemaro – Kontaktformular-Handler
 *
 * Unterstützt sowohl AJAX (Accept: application/json → JSON-Antwort)
 * als auch klassisches HTML-POST (303 See Other Redirect).
 * Keine Datei-Uploads erlaubt.
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/mail-helper.php';

const MAX_BODY_BYTES = 65536;
const CSRF_MAX_AGE_SECONDS = 7200;
const RATE_LIMIT_WINDOW_SECONDS = 600;
const RATE_LIMIT_MAX_REQUESTS = 5;
const DEDUP_WINDOW_SECONDS = 120;

$wantsJson = requestWantsJson();

if ($wantsJson) {
    header('Content-Type: application/json; charset=utf-8');
}
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Cache-Control: no-store, no-cache, must-revalidate');

/* ───── 1. Nur POST ───── */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respondJsonForce(405, false, 'Nur POST-Anfragen sind erlaubt.', $wantsJson);
}

/* ───── 2. Keine Datei-Uploads zulassen ───── */
if (!empty($_FILES)) {
    respondJsonForce(400, false, 'Datei-Uploads sind nicht zulässig.', $wantsJson);
}

/* ───── 3. Anfragegröße begrenzen ───── */
$contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
if ($contentLength > MAX_BODY_BYTES) {
    respondJsonForce(413, false, 'Die Anfrage ist zu groß.', $wantsJson);
}

/* ───── 4. Sichere Session starten ───── */
$isHttps = isHttpsRequest();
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

/* ───── 5. Honeypot (stiller Erfolg ohne Mailversand) ───── */
$honeypot = trim((string) ($_POST['website'] ?? ''));
if ($honeypot !== '') {
    respondOutcome(200, true, 'Vielen Dank für Ihre Nachricht.', $wantsJson);
}

/* ───── 6. CSRF-Token ODER strikte Same-Origin-Prüfung (Non-JS) ───── */
$csrfToken = trim((string) ($_POST['csrf_token'] ?? ''));
if ($csrfToken !== '') {
    $sessionToken = $_SESSION['csrf_token_contact'] ?? null;
    $sessionTs = isset($_SESSION['csrf_token_contact_ts']) ? (int) $_SESSION['csrf_token_contact_ts'] : 0;
    $tokenExpired = ($sessionTs > 0 && (time() - $sessionTs) > CSRF_MAX_AGE_SECONDS);

    if (
        !is_string($sessionToken) ||
        $sessionToken === '' ||
        $tokenExpired ||
        !hash_equals($sessionToken, $csrfToken)
    ) {
        unset($_SESSION['csrf_token_contact'], $_SESSION['csrf_token_contact_ts']);
        respondJsonForce(403, false, 'Sicherheitstoken ungültig oder abgelaufen. Bitte laden Sie die Seite neu.', $wantsJson);
    }

    // Einmal-Token verbrauchen
    unset($_SESSION['csrf_token_contact'], $_SESSION['csrf_token_contact_ts']);
} else {
    if (!isSameOriginRequest()) {
        respondJsonForce(403, false, 'Ungültige Anfragequelle.', $wantsJson);
    }
}

/* ───── 7. IP-Rate-Limiting (storage/.ratelimit/) ───── */
$rateLimitDir = dirname(__DIR__) . '/storage/.ratelimit';
$clientIp = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
$now = time();

if (vemaroEnsureProtectedDir($rateLimitDir)) {
    pruneStaleFiles($rateLimitDir, 3600);

    $rateLimitFile = $rateLimitDir . '/contact_' . hash('sha256', $clientIp) . '.json';
    if (!checkAndRecordRateLimit($rateLimitFile, $now, RATE_LIMIT_WINDOW_SECONDS, RATE_LIMIT_MAX_REQUESTS)) {
        respondOutcome(429, false, 'Zu viele Anfragen. Bitte warten Sie einige Minuten.', $wantsJson);
    }
}

/* ───── 8. Eingaben bereinigen & strikt validieren ───── */
$name = sanitizeInput((string) ($_POST['name'] ?? ''));
$email = sanitizeInput((string) ($_POST['email'] ?? ''));
$phone = sanitizeInput((string) ($_POST['phone'] ?? ''));
$service = sanitizeInput((string) ($_POST['service'] ?? ''));
$message = sanitizeInput((string) ($_POST['message'] ?? ''));
$consentRaw = strtolower(sanitizeInput((string) ($_POST['privacyConsent'] ?? '')));

if (containsHeaderInjection($name) || containsHeaderInjection($email) || containsHeaderInjection($phone)) {
    respondOutcome(400, false, 'Ungültige Zeichen in der Eingabe erkannt.', $wantsJson);
}

$nameLen = mb_strlen($name, 'UTF-8');
if ($nameLen < 2 || $nameLen > 120) {
    respondOutcome(400, false, 'Bitte geben Sie Ihren Namen an (2 bis 120 Zeichen).', $wantsJson);
}

if ($email === '' || strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    respondOutcome(400, false, 'Bitte geben Sie eine gültige E-Mail-Adresse an.', $wantsJson);
}

if ($phone !== '' && mb_strlen($phone, 'UTF-8') > 40) {
    respondOutcome(400, false, 'Die Telefonnummer ist zu lang (max. 40 Zeichen).', $wantsJson);
}

$serviceLabels = [
    'kassenkraefte'     => 'Kassenkräfte',
    'warenverraeumung'  => 'Warenverräumung',
    'lagerhelfer'       => 'Lagerhelfer',
    'reinigungskraefte' => 'Reinigungskräfte',
    'sonstiges'         => 'Sonstiges',
];

if ($service === '') {
    $serviceLabel = 'Nicht angegeben';
} elseif (array_key_exists($service, $serviceLabels)) {
    $serviceLabel = $serviceLabels[$service];
} else {
    respondOutcome(400, false, 'Bitte wählen Sie eine gültige Leistung aus.', $wantsJson);
}

$messageLen = mb_strlen($message, 'UTF-8');
if ($messageLen < 10 || $messageLen > 5000) {
    respondOutcome(400, false, 'Bitte beschreiben Sie Ihr Anliegen (10 bis 5000 Zeichen).', $wantsJson);
}

if (!in_array($consentRaw, ['on', '1', 'true', 'yes'], true)) {
    respondOutcome(400, false, 'Bitte bestätigen Sie die Datenschutzerklärung.', $wantsJson);
}

/* ───── 9. Duplikat-Schutz (120-Sekunden-Fenster) ───── */
$dedupFile = null;
if (is_dir($rateLimitDir)) {
    $dedupHash = hash('sha256', $clientIp . '|' . strtolower($email) . '|' . $message);
    $dedupFile = $rateLimitDir . '/dedup_' . $dedupHash . '.json';
    if (!claimDedupSlot($dedupFile, $now, DEDUP_WINDOW_SECONDS)) {
        respondOutcome(429, false, 'Diese Anfrage wurde bereits übermittelt. Bitte warten Sie einen Moment.', $wantsJson);
    }
}

/* ───── 10. Server-kontrollierte Header & E-Mail-Versand ───── */
$mailTo = vemaroSanitizeHeaderValue((string) MAIL_TO);
$mailFrom = vemaroSanitizeHeaderValue((string) MAIL_FROM);
$safeReplyTo = vemaroSanitizeHeaderValue($email);

$adminHeaders = [
    'From: Vemaro Kontakt <' . $mailFrom . '>',
    'Reply-To: ' . $safeReplyTo,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$adminSubject = vemaroEncodeHeader('Kontaktanfrage – ' . mb_substr($name, 0, 80, 'UTF-8'));

$adminBodyLines = [
    'Neue Kontaktanfrage über vemaro.de',
    '========================================',
    '',
    'Name:     ' . $name,
    'E-Mail:   ' . $email,
    'Telefon:  ' . ($phone !== '' ? $phone : '-'),
    'Leistung: ' . $serviceLabel,
    '',
    'Nachricht:',
    '----------------------------------------',
    $message,
];

$sent = sendMailSecure(
    $mailTo,
    $adminSubject,
    implode("\r\n", $adminBodyLines),
    $adminHeaders,
    $mailFrom
);

if (!$sent) {
    // Duplikat-Sperre freigeben, damit ein erneuter Versuch nach Behebung möglich ist
    if ($dedupFile !== null && is_file($dedupFile)) {
        @unlink($dedupFile);
    }
    respondOutcome(500, false, 'Ihre Nachricht konnte derzeit nicht gesendet werden. Bitte versuchen Sie es später erneut.', $wantsJson);
}

/* ───── 11. Bestätigungsmail an Absender ───── */
$autoReplyHeaders = [
    'From: Vemaro <' . $mailFrom . '>',
    'Reply-To: ' . $mailTo,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$autoReplySubject = vemaroEncodeHeader('Ihre Anfrage bei Vemaro');
$autoReplyBody = implode("\r\n", [
    'Guten Tag ' . mb_substr($name, 0, 100, 'UTF-8') . ',',
    '',
    'vielen Dank für Ihre Nachricht. Wir haben Ihre Anfrage erhalten und melden uns schnellstmöglich bei Ihnen.',
    '',
    'Freundliche Grüße',
    'Ihr Vemaro-Team',
]);

sendMailSecure(
    $safeReplyTo,
    $autoReplySubject,
    $autoReplyBody,
    $autoReplyHeaders,
    $mailFrom
);

respondOutcome(200, true, 'Ihre Nachricht wurde erfolgreich gesendet.', $wantsJson);


/* ════════════════════════════════════════════════════════════════
   HILFSFUNKTIONEN
   ════════════════════════════════════════════════════════════════ */

function requestWantsJson(): bool
{
    $accept = strtolower((string) ($_SERVER['HTTP_ACCEPT'] ?? ''));
    $xhr = strtolower((string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? ''));
    return str_contains($accept, 'application/json') || $xhr === 'xmlhttprequest';
}

function isHttpsRequest(): bool
{
    return (
        (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') ||
        (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) ||
        (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https')
    );
}

function parseNormalizedOrigin(string $url): ?array
{
    $parts = parse_url($url);
    if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
        return null;
    }

    $scheme = strtolower((string) $parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        return null;
    }

    $host = strtolower((string) $parts['host']);
    $port = isset($parts['port']) ? (int) $parts['port'] : ($scheme === 'https' ? 443 : 80);

    return [
        'scheme' => $scheme,
        'host'   => $host,
        'port'   => $port,
    ];
}

function isSameOriginRequest(): bool
{
    $sourceHeader = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($sourceHeader === '' || strtolower($sourceHeader) === 'null') {
        $sourceHeader = trim((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    }

    if ($sourceHeader === '') {
        return false;
    }

    $source = parseNormalizedOrigin($sourceHeader);
    if ($source === null) {
        return false;
    }

    $allowed = [];

    $configured = parseNormalizedOrigin((string) SITE_ORIGIN);
    if ($configured !== null) {
        $allowed[] = $configured;
    }

    $httpHost = trim((string) ($_SERVER['HTTP_HOST'] ?? ''));
    if ($httpHost !== '') {
        $currentScheme = isHttpsRequest() ? 'https' : 'http';
        $current = parseNormalizedOrigin($currentScheme . '://' . $httpHost);
        if ($current !== null) {
            $allowed[] = $current;
        }
    }

    foreach ($allowed as $candidate) {
        if (
            $source['scheme'] === $candidate['scheme'] &&
            $source['host'] === $candidate['host'] &&
            $source['port'] === $candidate['port']
        ) {
            return true;
        }
    }

    return false;
}

function containsHeaderInjection(string $value): bool
{
    return preg_match('/[\r\n\x00]/', $value) === 1;
}

function sanitizeInput(string $value): string
{
    return trim(str_replace("\x00", '', $value));
}

function checkAndRecordRateLimit(string $file, int $now, int $windowSeconds, int $maxRequests): bool
{
    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return true;
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return true;
    }

    $raw = stream_get_contents($fp);
    $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
    $timestamps = [];

    if (is_array($decoded)) {
        foreach ($decoded as $ts) {
            if (is_int($ts) && ($now - $ts) < $windowSeconds) {
                $timestamps[] = $ts;
            }
        }
    }

    if (count($timestamps) >= $maxRequests) {
        flock($fp, LOCK_UN);
        fclose($fp);
        return false;
    }

    $timestamps[] = $now;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, (string) json_encode(array_values($timestamps)));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    return true;
}

function claimDedupSlot(string $file, int $now, int $windowSeconds): bool
{
    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return true;
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return true;
    }

    $raw = stream_get_contents($fp);
    $lastTs = 0;
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded) && isset($decoded['ts'])) {
            $lastTs = (int) $decoded['ts'];
        }
    }

    if ($lastTs > 0 && ($now - $lastTs) < $windowSeconds) {
        flock($fp, LOCK_UN);
        fclose($fp);
        return false;
    }

    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, (string) json_encode(['ts' => $now]));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    return true;
}

function pruneStaleFiles(string $dir, int $maxAgeSeconds): void
{
    // Gelegentliche Bereinigung (~5% der Anfragen), um I/O gering zu halten
    try {
        if (random_int(1, 20) !== 1) {
            return;
        }
    } catch (Throwable) {
        return;
    }

    $files = @glob($dir . '/*.json');
    if (!is_array($files)) {
        return;
    }

    $cutoff = time() - $maxAgeSeconds;
    foreach ($files as $file) {
        $mtime = @filemtime($file);
        if ($mtime !== false && $mtime < $cutoff) {
            @unlink($file);
        }
    }
}

function respondJsonForce(int $status, bool $success, string $message, bool $wantsJson): never
{
    http_response_code($status);
    if ($wantsJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => $success,
            'message' => $message,
        ], JSON_UNESCAPED_UNICODE);
    } else {
        header('Content-Type: text/plain; charset=utf-8');
        echo $message;
    }
    exit;
}

function respondOutcome(int $status, bool $success, string $message, bool $wantsJson): never
{
    if ($wantsJson) {
        http_response_code($status);
        echo json_encode([
            'success' => $success,
            'message' => $message,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $target = $success ? '../danke.html?type=kontakt' : '../kontakt.html?status=error';
    header('Location: ' . $target, true, 303);
    exit;
}
