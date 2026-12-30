<?php
declare(strict_types=1);

/*
 * Vemaro – CLI-Hilfsskript zur Generierung eines Admin-Passwort-Hashes
 *
 * Verwendung (nur über die Kommandozeile, niemals im Webroot deployen):
 *   php scripts/generate-admin-hash.php
 *
 * Alternativ über Umgebungsvariable:
 *   VEMARO_NEW_ADMIN_PASSWORD='...' php scripts/generate-admin-hash.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Forbidden: Dieses Skript darf nur über die CLI ausgeführt werden.');
}

const MIN_PASSWORD_LENGTH = 12;

/**
 * Liest ein Passwort möglichst ohne Echo von STDIN.
 */
function readPasswordFromStdin(string $prompt): string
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

$envPassword = getenv('VEMARO_NEW_ADMIN_PASSWORD');
if ($envPassword !== false && $envPassword !== '') {
    $password = $envPassword;
} else {
    $password = readPasswordFromStdin('Neues Admin-Passwort (mind. 12 Zeichen): ');
    if ($password === '') {
        fwrite(STDERR, "Abbruch: Es wurde kein Passwort eingegeben.\n");
        exit(1);
    }

    $confirm = readPasswordFromStdin('Passwort bestätigen: ');
    if (!hash_equals($password, $confirm)) {
        fwrite(STDERR, "Fehler: Die Passwörter stimmen nicht überein.\n");
        exit(1);
    }
}

if (mb_strlen($password) < MIN_PASSWORD_LENGTH) {
    fwrite(STDERR, sprintf("Fehler: Das Passwort muss mindestens %d Zeichen lang sein.\n", MIN_PASSWORD_LENGTH));
    exit(1);
}

$algo = defined('PASSWORD_BCRYPT') ? PASSWORD_BCRYPT : PASSWORD_DEFAULT;
$hash = password_hash($password, $algo, ['cost' => 12]);

if (!is_string($hash) || $hash === '') {
    fwrite(STDERR, "Fehler: Hash konnte nicht erstellt werden.\n");
    exit(1);
}

fwrite(STDOUT, PHP_EOL . "Tragen Sie folgende Zeile in handler/config.local.php ein:" . PHP_EOL);
fwrite(STDOUT, sprintf("define('ADMIN_PASSWORD_HASH', %s);" . PHP_EOL, var_export($hash, true)));
