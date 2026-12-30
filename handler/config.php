<?php
declare(strict_types=1);

/*
 * Vemaro – Globale Konfiguration (ohne hartkodierte Zugangsdaten)
 *
 * Ladereihenfolge:
 *   1. Lokale, nicht getrackte Datei: handler/config.local.php (falls vorhanden)
 *   2. Umgebungsvariablen (VEMARO_*)
 *   3. Sichere Standardwerte (leere Strings für Secrets)
 *
 * Kopieren Sie handler/config.example.php nach handler/config.local.php,
 * um Datenbank-Zugangsdaten und ADMIN_PASSWORD_HASH auf IONOS zu hinterlegen.
 */

if (
    PHP_SAPI !== 'cli' &&
    isset($_SERVER['SCRIPT_FILENAME']) &&
    realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__
) {
    http_response_code(403);
    exit('Forbidden');
}

if (!function_exists('vemaroIsLocalRequest')) {
    function vemaroIsLocalRequest(): bool
    {
        if (PHP_SAPI === 'cli') {
            return true;
        }

        $remoteAddr = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        $httpHost = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));

        $isLoopback = in_array($remoteAddr, ['127.0.0.1', '::1'], true);
        $isLocalHost = (
            str_starts_with($httpHost, 'localhost') ||
            str_starts_with($httpHost, '127.0.0.1') ||
            str_starts_with($httpHost, '[::1]')
        );

        return $isLoopback && $isLocalHost;
    }
}

$localConfig = __DIR__ . '/config.local.php';
if (is_file($localConfig)) {
    require_once $localConfig;
} elseif (vemaroIsLocalRequest() && basename(dirname(__DIR__)) === 'dist') {
    // Lokal aus dist/ ausgeliefert: Projekt-Root-Konfiguration lesen,
    // damit npm run build (emptyOutDir: true) keine lokalen Secrets löscht
    // und dist/ niemals config.local.php enthält.
    $rootLocalConfig = dirname(__DIR__, 2) . '/handler/config.local.php';
    if (is_file($rootLocalConfig)) {
        require_once $rootLocalConfig;
    }
}

if (!function_exists('vemaroEnv')) {
    function vemaroEnv(string $key, string $default = ''): string
    {
        $value = getenv($key);
        if ($value === false) {
            return $default;
        }
        $trimmed = trim($value);
        return $trimmed !== '' ? $trimmed : $default;
    }
}

// Datenbank-Treiber ('mysql' für IONOS-Produktion; 'sqlite' ausschließlich lokal)
if (!defined('DB_DRIVER')) {
    define('DB_DRIVER', strtolower(vemaroEnv('VEMARO_DB_DRIVER', 'mysql')));
}
if (!defined('DB_SQLITE_PATH')) {
    define('DB_SQLITE_PATH', vemaroEnv('VEMARO_DB_SQLITE_PATH', ''));
}

// Datenbank-Konfiguration (leer = automatischer Fallback auf jobs.json)
if (!defined('DB_HOST')) {
    define('DB_HOST', vemaroEnv('VEMARO_DB_HOST', ''));
}
if (!defined('DB_NAME')) {
    define('DB_NAME', vemaroEnv('VEMARO_DB_NAME', ''));
}
if (!defined('DB_USER')) {
    define('DB_USER', vemaroEnv('VEMARO_DB_USER', ''));
}
if (!defined('DB_PASS')) {
    define('DB_PASS', vemaroEnv('VEMARO_DB_PASS', ''));
}

// Admin-Passwort-Hash (leer = Login deaktiviert, Setup-Hinweis wird angezeigt)
if (!defined('ADMIN_PASSWORD_HASH')) {
    define('ADMIN_PASSWORD_HASH', vemaroEnv('VEMARO_ADMIN_PASSWORD_HASH', ''));
}

// E-Mail- und Domain-Einstellungen (keine Secrets)
if (!defined('MAIL_TO')) {
    define('MAIL_TO', vemaroEnv('VEMARO_MAIL_TO', 'info@vemaro.de'));
}
if (!defined('MAIL_FROM')) {
    define('MAIL_FROM', vemaroEnv('VEMARO_MAIL_FROM', 'info@vemaro.de'));
}
if (!defined('SITE_ORIGIN')) {
    define('SITE_ORIGIN', vemaroEnv('VEMARO_SITE_ORIGIN', 'https://vemaro.de'));
}

// Optionale SMTP-Konstanten (leer = Standard IONOS PHP mail() Transport)
if (!defined('SMTP_HOST')) {
    define('SMTP_HOST', vemaroEnv('VEMARO_SMTP_HOST', ''));
}
if (!defined('SMTP_PORT')) {
    $envPort = vemaroEnv('VEMARO_SMTP_PORT', '587');
    $portInt = ctype_digit($envPort) ? (int) $envPort : 587;
    define('SMTP_PORT', ($portInt >= 1 && $portInt <= 65535) ? $portInt : 587);
}
if (!defined('SMTP_USER')) {
    define('SMTP_USER', vemaroEnv('VEMARO_SMTP_USER', ''));
}
if (!defined('SMTP_PASS')) {
    define('SMTP_PASS', vemaroEnv('VEMARO_SMTP_PASS', ''));
}
if (!defined('SMTP_SECURE')) {
    define('SMTP_SECURE', vemaroEnv('VEMARO_SMTP_SECURE', 'tls'));
}
