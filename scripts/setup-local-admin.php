<?php
declare(strict_types=1);

/*
 * Vemaro – Interaktives CLI-Setup für das lokale Admin-Portal
 *
 * Verwendung (ausschließlich lokal im Terminal, niemals deployen):
 *   php scripts/setup-local-admin.php
 *
 * Richtet ein:
 *   1. Passwort-Hash (bcrypt cost 12) über verdeckte Terminaleingabe
 *   2. Nicht getrackte Datei: handler/config.local.php (chmod 0600)
 *      → wird automatisch von dist/handler/config.php auf localhost gelesen
 *      → bleibt bei npm run build (emptyOutDir: true) vollständig erhalten
 *      → wird niemals nach dist/ oder Git übernommen
 *   3. Isolierte lokale SQLite-Datenbank: storage/local-jobs.sqlite
 *      (einmalig befüllt aus jobs.json; jobs.json selbst bleibt unverändert)
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Forbidden: Dieses Skript darf nur über die CLI ausgeführt werden.');
}

const MIN_LOCAL_ADMIN_PASSWORD_LENGTH = 12;

$projectRoot = dirname(__DIR__);
$localConfigPath = $projectRoot . '/handler/config.local.php';
$sqlitePath = $projectRoot . '/storage/local-jobs.sqlite';
$storageDir = $projectRoot . '/storage';

/**
 * Liest ein Passwort verdeckt (ohne Echo) über STDIN.
 */
function promptHiddenPassword(string $prompt): string
{
    fwrite(STDOUT, $prompt);

    $isTty = function_exists('stream_isatty') ? stream_isatty(STDIN) : false;
    $echoHidden = false;

    if ($isTty && DIRECTORY_SEPARATOR === '/' && function_exists('shell_exec')) {
        $sttyState = @shell_exec('stty -g');
        if (is_string($sttyState) && trim($sttyState) !== '') {
            @shell_exec('stty -echo');
            $echoHidden = true;
        }
    }

    $line = fgets(STDIN);

    if ($echoHidden) {
        @shell_exec('stty echo');
        fwrite(STDOUT, PHP_EOL);
    }

    return $line === false ? '' : rtrim($line, "\r\n");
}

fwrite(STDOUT, PHP_EOL . "Vemaro – Lokale Admin-Portal-Einrichtung" . PHP_EOL);
fwrite(STDOUT, "----------------------------------------" . PHP_EOL);

$password = promptHiddenPassword('Neues lokales Admin-Passwort (mind. 12 Zeichen): ');
if ($password === '') {
    fwrite(STDERR, "Abbruch: Es wurde kein Passwort eingegeben.\n");
    exit(1);
}

$confirm = promptHiddenPassword('Passwort bestätigen: ');
if (!hash_equals($password, $confirm)) {
    fwrite(STDERR, "Fehler: Die Passwörter stimmen nicht überein.\n");
    exit(1);
}

if (mb_strlen($password, 'UTF-8') < MIN_LOCAL_ADMIN_PASSWORD_LENGTH) {
    fwrite(
        STDERR,
        sprintf("Fehler: Das Passwort muss mindestens %d Zeichen lang sein.\n", MIN_LOCAL_ADMIN_PASSWORD_LENGTH)
    );
    exit(1);
}

$algo = defined('PASSWORD_BCRYPT') ? PASSWORD_BCRYPT : PASSWORD_DEFAULT;
$hash = password_hash($password, $algo, ['cost' => 12]);
unset($password, $confirm);

if (!is_string($hash) || $hash === '') {
    fwrite(STDERR, "Fehler: Passwort-Hash konnte nicht erzeugt werden.\n");
    exit(1);
}

if (!is_dir($storageDir) && !@mkdir($storageDir, 0755, true) && !is_dir($storageDir)) {
    fwrite(STDERR, "Fehler: Das Verzeichnis storage/ konnte nicht erstellt werden.\n");
    exit(1);
}

$configPhp = <<<'PHP'
<?php
declare(strict_types=1);

/*
 * Vemaro – Lokale Entwicklungskonfiguration (NICHT in Git, NICHT deployen)
 * Erstellt mit: php scripts/setup-local-admin.php
 */

if (
    PHP_SAPI !== 'cli' &&
    isset($_SERVER['SCRIPT_FILENAME']) &&
    realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__
) {
    http_response_code(403);
    exit('Forbidden');
}

// Isolierte lokale SQLite-Datenbank (unabhängig von IONOS MySQL)
define('DB_DRIVER', 'sqlite');
define('DB_SQLITE_PATH', {$sqliteExport});

// Admin-Passwort-Hash (bcrypt cost 12)
define('ADMIN_PASSWORD_HASH', {$hashExport});

// Lokale Standardwerte
define('MAIL_TO', 'info@vemaro.de');
define('MAIL_FROM', 'info@vemaro.de');
define('SITE_ORIGIN', 'http://127.0.0.1:8080');

PHP;

// Replace placeholders safely with var_export so quotes/backslashes are strictly escaped
$configPhp = str_replace(
    ['{$sqliteExport}', '{$hashExport}'],
    [var_export($sqlitePath, true), var_export($hash, true)],
    $configPhp
);

$tmpPath = $localConfigPath . '.tmp.' . bin2hex(random_bytes(4));
if (@file_put_contents($tmpPath, $configPhp, LOCK_EX) === false) {
    fwrite(STDERR, "Fehler: handler/config.local.php konnte nicht geschrieben werden.\n");
    exit(1);
}
@chmod($tmpPath, 0600);
if (!@rename($tmpPath, $localConfigPath)) {
    @unlink($tmpPath);
    fwrite(STDERR, "Fehler: Temporäre Konfigurationsdatei konnte nicht verschoben werden.\n");
    exit(1);
}

// Lokale SQLite-Datenbank einmalig anlegen & aus jobs.json vorbefüllen
require_once $projectRoot . '/handler/config.php';
require_once $projectRoot . '/handler/db.php';

$pdo = getDbConnection();
if ($pdo === null) {
    fwrite(STDERR, "Warnung: config.local.php wurde geschrieben, aber die lokale SQLite-DB konnte nicht geöffnet werden.\n");
    exit(1);
}

$jobCount = (int) $pdo->query('SELECT COUNT(*) FROM jobs')->fetchColumn();

fwrite(STDOUT, PHP_EOL . "Einrichtung abgeschlossen." . PHP_EOL);
fwrite(STDOUT, "- Konfiguration gespeichert: handler/config.local.php (Rechte 0600, in .gitignore)" . PHP_EOL);
fwrite(STDOUT, sprintf("- Lokale Datenbank bereit:   storage/local-jobs.sqlite (%d Stellen)" . PHP_EOL, $jobCount));
fwrite(STDOUT, "- Bleibt nach `npm run build` erhalten und wird NICHT in dist/ kopiert." . PHP_EOL);
fwrite(STDOUT, "- Admin-Portal lokal:        http://127.0.0.1:8080/vemaro-admin-portal.php" . PHP_EOL . PHP_EOL);
