<?php
declare(strict_types=1);

/*
 * Vemaro – Datenbankverbindung (PDO / MySQL)
 *
 * Liefert null zurück, wenn Zugangsdaten fehlen oder keine Verbindung möglich ist,
 * damit die Karriere-Seite sauber auf jobs.json zurückfällt.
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
 * Gibt eine aktive PDO-Verbindung zurück oder null, falls nicht konfiguriert / nicht erreichbar.
 */
function getDbConnection(): ?PDO
{
    static $pdo = null;
    static $attempted = false;

    if ($pdo !== null) {
        return $pdo;
    }

    if ($attempted) {
        return null;
    }

    $attempted = true;

    $host = trim((string) DB_HOST);
    $name = trim((string) DB_NAME);
    $user = trim((string) DB_USER);
    $pass = (string) DB_PASS;

    if ($host === '' || $name === '' || $user === '') {
        return null;
    }

    try {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $name);
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_TIMEOUT            => 5,
        ];

        $pdo = new PDO($dsn, $user, $pass, $options);
        return $pdo;
    } catch (PDOException $e) {
        error_log('Vemaro Datenbankverbindung nicht verfügbar (SQLSTATE: ' . (string) $e->getCode() . ').');
        return null;
    }
}
