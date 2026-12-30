<?php
declare(strict_types=1);

/*
 * Vemaro – E-Mail-Hilfsfunktion (IONOS-kompatibles PHP mail())
 *
 * - Auf Produktion (IONOS): Versand über PHP mail() mit validiertem -f Envelope-Sender.
 *   Bei Fehlern wird nur ein generischer Status in error_log() geschrieben — keine
 *   personenbezogenen Nachrichteninhalte auf der Festplatte!
 * - Ausschließlich lokal (Loopback-IP UND localhost-Host): Simulation in storage/.emails/
 *   zur gefahrlosen lokalen Entwicklung.
 *
 * Hinweis: Optionale SMTP_* Konstanten in handler/config.local.php sind als Platzhalter
 * vorbereitet; der aktive Transport ist IONOS PHP mail().
 */

if (
    PHP_SAPI !== 'cli' &&
    isset($_SERVER['SCRIPT_FILENAME']) &&
    realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__
) {
    http_response_code(403);
    exit('Forbidden');
}

require_once __DIR__ . '/config.php';

/**
 * Prüft strikt, ob die Anfrage lokal ausgeführt wird (Loopback-Adresse UND lokaler Hostname).
 */
function vemaroIsLocalEnvironment(): bool
{
    $remoteAddr = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $rawHost = strtolower(trim((string) ($_SERVER['HTTP_HOST'] ?? '')));

    // Port entfernen (IPv4/Hostname und IPv6 [::1]:8000)
    if (str_starts_with($rawHost, '[')) {
        $closing = strpos($rawHost, ']');
        $host = $closing !== false ? substr($rawHost, 0, $closing + 1) : $rawHost;
    } else {
        $host = explode(':', $rawHost)[0];
    }

    $isLoopbackIp = in_array($remoteAddr, ['127.0.0.1', '::1'], true);
    $isLocalHost = in_array($host, ['localhost', '127.0.0.1', '[::1]', '::1'], true);

    return $isLoopbackIp && $isLocalHost;
}

/**
 * Entfernt CRLF- und Null-Bytes aus einem E-Mail-Header-Wert.
 */
function vemaroSanitizeHeaderValue(string $value): string
{
    return trim(str_replace(["\r", "\n", "\x00"], '', $value));
}

/**
 * Validiert eine einfache E-Mail-Adresse (ohne Anzeigenamen) für Envelope-Sender / Header.
 */
function vemaroIsValidPlainEmail(string $email): bool
{
    if ($email === '' || strlen($email) > 254) {
        return false;
    }
    if (preg_match('/[\r\n\x00\s<>]/', $email) === 1) {
        return false;
    }
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

/**
 * Kodiert eine Betreffzeile RFC-2047-konform als UTF-8 Base64.
 */
function vemaroEncodeHeader(string $value): string
{
    $clean = vemaroSanitizeHeaderValue($value);
    return '=?UTF-8?B?' . base64_encode($clean) . '?=';
}

/**
 * Bereinigt einen Header-Block (String oder Array) gegen Header-Injection.
 */
function vemaroNormalizeHeaders(string|array $headers): string
{
    $lines = is_array($headers)
        ? $headers
        : (preg_split('/\r\n|\r|\n/', $headers) ?: []);

    $sanitized = [];
    foreach ($lines as $line) {
        $clean = str_replace(["\r", "\n", "\x00"], '', (string) $line);
        $clean = trim($clean);
        if ($clean === '' || !str_contains($clean, ':')) {
            continue;
        }
        [$name, $val] = explode(':', $clean, 2);
        $name = trim($name);
        $val = trim($val);
        if ($name === '' || preg_match('/^[A-Za-z0-9\-]+$/', $name) !== 1) {
            continue;
        }
        $sanitized[] = $name . ': ' . $val;
    }

    return implode("\r\n", $sanitized);
}

/**
 * Stellt sicher, dass das lokale Simulationsverzeichnis gegen Direktzugriff geschützt ist.
 */
function vemaroEnsureProtectedDir(string $dir): bool
{
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        return false;
    }

    $htaccess = $dir . '/.htaccess';
    if (!is_file($htaccess)) {
        $rules = "Options -Indexes -ExecCGI\n"
            . "RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .php8 .phps .phar .cgi .pl .py .sh .shtml\n"
            . "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
            . "<IfModule !mod_authz_core.c>\n  Order deny,allow\n  Deny from all\n</IfModule>\n";
        @file_put_contents($htaccess, $rules, LOCK_EX);
    }

    $indexFile = $dir . '/index.html';
    if (!is_file($indexFile)) {
        @file_put_contents($indexFile, '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>403</title></head><body></body></html>', LOCK_EX);
    }

    return true;
}

/**
 * Sendet eine E-Mail sicher über IONOS PHP mail() oder simuliert sie ausschließlich lokal.
 *
 * @param string       $to           Empfänger-E-Mail (eine reine Adresse)
 * @param string       $subject      Betreffzeile (bereits RFC-2047-kodiert empfohlen)
 * @param string       $body         Nachrichtentext (UTF-8)
 * @param string|array $headers      Header als String oder Array
 * @param string       $envelopeFrom Optionaler Envelope-Sender (Standard: MAIL_FROM)
 */
function sendMailSecure(
    string $to,
    string $subject,
    string $body,
    string|array $headers,
    string $envelopeFrom = ''
): bool {
    $safeTo = vemaroSanitizeHeaderValue($to);
    $safeSubject = vemaroSanitizeHeaderValue($subject);
    $safeHeaders = vemaroNormalizeHeaders($headers);

    if (!vemaroIsValidPlainEmail($safeTo)) {
        error_log('Vemaro mail rejected: invalid recipient format at ' . gmdate('c'));
        return false;
    }

    // Zeilenenden im Body auf CRLF normalisieren und Null-Bytes entfernen
    $safeBody = str_replace("\x00", '', $body);
    $safeBody = preg_replace('/\r\n|\r|\n/', "\r\n", $safeBody) ?? $safeBody;

    // 1. Lokale Testumgebung: nur simulieren, nicht real versenden
    if (vemaroIsLocalEnvironment()) {
        $logDir = dirname(__DIR__) . '/storage/.emails';
        if (vemaroEnsureProtectedDir($logDir)) {
            $logFile = $logDir . '/emails_' . date('Y-m') . '.log';
            $entry = "========================================================================\n"
                . sprintf("ZEITPUNKT: %s\nSTATUS:    LOKALER TEST (SIMULIERT)\n", date('Y-m-d H:i:s'))
                . sprintf("EMPFÄNGER: %s\nBETREFF:   %s\n", $safeTo, $safeSubject)
                . "--------------------------- HEADER -------------------------------------\n"
                . $safeHeaders . "\n"
                . "--------------------------- INHALT -------------------------------------\n"
                . $safeBody . "\n"
                . "========================================================================\n\n";
            @file_put_contents($logFile, $entry, FILE_APPEND | LOCK_EX);
            @chmod($logFile, 0600);
        }
        return true;
    }

    // 2. Hinweis, falls SMTP-Platzhalter gesetzt wurden (derzeit nur PHP mail() aktiv)
    if (trim((string) SMTP_HOST) !== '') {
        error_log('Vemaro notice: SMTP_HOST is configured, but native PHP mail() transport is active.');
    }

    // 3. Envelope-Sender für IONOS-Zustellbarkeit absichern (-f Argument)
    $candidateEnvelope = $envelopeFrom !== '' ? vemaroSanitizeHeaderValue($envelopeFrom) : vemaroSanitizeHeaderValue((string) MAIL_FROM);
    $additionalParams = '';
    if (
        vemaroIsValidPlainEmail($candidateEnvelope) &&
        preg_match('/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/', $candidateEnvelope) === 1
    ) {
        $additionalParams = '-f' . $candidateEnvelope;
    }

    $sent = $additionalParams !== ''
        ? @mail($safeTo, $safeSubject, $safeBody, $safeHeaders, $additionalParams)
        : @mail($safeTo, $safeSubject, $safeBody, $safeHeaders);

    // Bei Produktionsfehler NUR generische Metadaten protokollieren (Datenschutz!)
    if (!$sent) {
        error_log('Vemaro mail() delivery failed at ' . gmdate('c'));
    }

    return $sent;
}
