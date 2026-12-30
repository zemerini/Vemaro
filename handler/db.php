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
 * Initialisiert bei lokalem SQLite-Betrieb die Tabelle `jobs` exakt wie in schema.sql
 * und übernimmt einmalig bestehende Stellen aus jobs.json (schreibgeschützt).
 */
function vemaroInitLocalSqlite(PDO $pdo): void
{
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS jobs (
            id VARCHAR(50) NOT NULL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            location VARCHAR(255) NOT NULL,
            workdays VARCHAR(100) NOT NULL,
            startDate VARCHAR(100) NOT NULL,
            employmentTypes TEXT NOT NULL,
            description TEXT NOT NULL,
            tasks TEXT NOT NULL,
            requirements TEXT NOT NULL,
            benefits TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )'
    );

    $count = (int) $pdo->query('SELECT COUNT(*) FROM jobs')->fetchColumn();
    if ($count > 0) {
        return;
    }

    $seedCandidates = [
        dirname(__DIR__) . '/jobs.json',
        dirname(__DIR__, 2) . '/jobs.json',
    ];
    $seedFile = null;
    foreach ($seedCandidates as $candidate) {
        if (is_file($candidate)) {
            $seedFile = $candidate;
            break;
        }
    }
    if ($seedFile === null) {
        return;
    }

    $raw = @file_get_contents($seedFile);
    $jobs = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($jobs)) {
        return;
    }

    $stmt = $pdo->prepare(
        'INSERT OR IGNORE INTO jobs
            (id, title, location, workdays, startDate, employmentTypes, description, tasks, requirements, benefits, created_at)
         VALUES
            (:id, :title, :location, :workdays, :startDate, :employmentTypes, :description, :tasks, :requirements, :benefits, :created_at)'
    );

    $baseTime = time() - count($jobs) * 60;
    foreach (array_values($jobs) as $index => $job) {
        if (!is_array($job) || empty($job['id']) || empty($job['title'])) {
            continue;
        }
        $stmt->execute([
            'id'              => (string) $job['id'],
            'title'           => (string) $job['title'],
            'location'        => (string) ($job['location'] ?? ''),
            'workdays'        => (string) ($job['workdays'] ?? ''),
            'startDate'       => (string) ($job['startDate'] ?? ''),
            'employmentTypes' => json_encode($job['employmentTypes'] ?? [], JSON_UNESCAPED_UNICODE),
            'description'     => (string) ($job['description'] ?? ''),
            'tasks'           => json_encode($job['tasks'] ?? [], JSON_UNESCAPED_UNICODE),
            'requirements'    => json_encode($job['requirements'] ?? [], JSON_UNESCAPED_UNICODE),
            'benefits'        => json_encode($job['benefits'] ?? [], JSON_UNESCAPED_UNICODE),
            'created_at'      => gmdate('Y-m-d H:i:s', $baseTime + ($index * 60)),
        ]);
    }
}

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

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    // Isolierte lokale Entwicklungsdatenbank (ausschließlich auf Loopback/CLI aktiv)
    $driver = defined('DB_DRIVER') ? strtolower(trim((string) DB_DRIVER)) : 'mysql';
    if ($driver === 'sqlite') {
        if (!function_exists('vemaroIsLocalRequest') || !vemaroIsLocalRequest()) {
            return null;
        }
        $sqlitePath = defined('DB_SQLITE_PATH') ? trim((string) DB_SQLITE_PATH) : '';
        if ($sqlitePath === '') {
            return null;
        }
        $dir = dirname($sqlitePath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        if (!is_dir($dir)) {
            error_log('Vemaro lokales SQLite-Verzeichnis nicht verfügbar.');
            return null;
        }

        try {
            $pdo = new PDO('sqlite:' . $sqlitePath, null, null, $options);
            vemaroInitLocalSqlite($pdo);
            return $pdo;
        } catch (PDOException $e) {
            error_log('Vemaro lokale SQLite-Verbindung fehlgeschlagen (SQLSTATE: ' . (string) $e->getCode() . ').');
            return null;
        }
    }

    $host = trim((string) DB_HOST);
    $name = trim((string) DB_NAME);
    $user = trim((string) DB_USER);
    $pass = (string) DB_PASS;

    if ($host === '' || $name === '' || $user === '') {
        return null;
    }

    try {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $name);
        $options[PDO::ATTR_TIMEOUT] = 5;

        $pdo = new PDO($dsn, $user, $pass, $options);
        return $pdo;
    } catch (PDOException $e) {
        error_log('Vemaro Datenbankverbindung nicht verfügbar (SQLSTATE: ' . (string) $e->getCode() . ').');
        return null;
    }
}
