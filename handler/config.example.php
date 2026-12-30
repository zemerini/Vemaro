<?php
declare(strict_types=1);

/*
 * Vemaro – Konfigurationsvorlage (OHNE echte Zugangsdaten)
 *
 * Einrichtung auf IONOS / lokal:
 *   1. Kopieren Sie diese Datei nach: handler/config.local.php
 *      (config.local.php steht in .gitignore und wird NICHT durch den Build überschrieben.)
 *   2. Tragen Sie Ihre MySQL-Zugangsdaten ein.
 *   3. Erzeugen Sie einen Admin-Passwort-Hash per CLI:
 *        php scripts/generate-admin-hash.php
 *      und tragen Sie den erzeugten Hash unten bei ADMIN_PASSWORD_HASH ein.
 *   4. Alternativ können alle Werte als Umgebungsvariablen (VEMARO_*) gesetzt werden.
 */

if (
    PHP_SAPI !== 'cli' &&
    isset($_SERVER['SCRIPT_FILENAME']) &&
    realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__
) {
    http_response_code(403);
    exit('Forbidden');
}

// MySQL-Datenbank (IONOS Kundencenter → Datenbanken)
define('DB_DRIVER', 'mysql');
define('DB_HOST', 'YOUR_DB_HOST');
define('DB_NAME', 'YOUR_DB_NAME');
define('DB_USER', 'YOUR_DB_USER');
define('DB_PASS', 'YOUR_DB_PASSWORD');

// Nur für lokale Entwicklung ohne MySQL (auf IONOS deaktiviert lassen!):
// Führen Sie lokal einfach aus: php scripts/setup-local-admin.php
// define('DB_DRIVER', 'sqlite');
// define('DB_SQLITE_PATH', '/absoluter/pfad/zum/projekt/storage/local-jobs.sqlite');

// Admin-Portal Passwort-Hash (generiert mit: php scripts/generate-admin-hash.php)
define('ADMIN_PASSWORD_HASH', 'YOUR_PASSWORD_HASH');

// E-Mail & kanonische Domain
define('MAIL_TO', 'info@vemaro.de');
define('MAIL_FROM', 'info@vemaro.de');
define('SITE_ORIGIN', 'https://vemaro.de');

// Optional: SMTP-Platzhalter (derzeit wird IONOS PHP mail() mit -f Envelope-Sender genutzt)
// define('SMTP_HOST', 'smtp.ionos.de');
// define('SMTP_PORT', 587);
// define('SMTP_USER', 'info@vemaro.de');
// define('SMTP_PASS', 'YOUR_SMTP_PASSWORD');
// define('SMTP_SECURE', 'tls');
