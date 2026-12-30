<?php
declare(strict_types=1);

/*
 * Vemaro – Job-Feed API
 *
 * Liefert alle aktiven Stellenangebote aus MySQL als JSON.
 * Fällt automatisch auf jobs.json zurück, wenn die Datenbank nicht konfiguriert
 * oder vorübergehend nicht erreichbar ist.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-cache, must-revalidate');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET' && $method !== 'HEAD') {
    http_response_code(405);
    header('Allow: GET, HEAD');
    echo json_encode(['error' => 'Method not allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . '/handler/db.php';

/**
 * Normalisiert eine JSON-Array-Spalte sicher zu einer Liste von Strings.
 *
 * @return list<string>
 */
function decodeStringList(mixed $raw): array
{
    $decoded = json_decode((string) $raw, true);
    if (!is_array($decoded)) {
        return [];
    }

    $result = [];
    foreach ($decoded as $item) {
        if (is_scalar($item)) {
            $result[] = (string) $item;
        }
    }
    return $result;
}

/**
 * Gibt statische Fallback-Stellen aus jobs.json aus.
 */
function serveFallbackJobs(): never
{
    $fallbackFile = __DIR__ . '/jobs.json';
    if (is_file($fallbackFile)) {
        $content = @file_get_contents($fallbackFile);
        if ($content !== false) {
            $decoded = json_decode($content, true);
            if (is_array($decoded)) {
                echo json_encode(array_values($decoded), JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
    }

    echo json_encode([], JSON_UNESCAPED_UNICODE);
    exit;
}

$db = getDbConnection();
if ($db === null) {
    serveFallbackJobs();
}

try {
    $stmt = $db->query(
        'SELECT id, title, location, workdays, startDate, employmentTypes, description, tasks, requirements, benefits
         FROM jobs
         ORDER BY created_at DESC'
    );
    $rows = $stmt->fetchAll();

    $formattedJobs = [];
    foreach ($rows as $row) {
        $formattedJobs[] = [
            'id'              => (string) $row['id'],
            'title'           => (string) $row['title'],
            'location'        => (string) $row['location'],
            'workdays'        => (string) $row['workdays'],
            'startDate'       => (string) $row['startDate'],
            'employmentTypes' => decodeStringList($row['employmentTypes']),
            'description'     => (string) $row['description'],
            'tasks'           => decodeStringList($row['tasks']),
            'requirements'    => decodeStringList($row['requirements']),
            'benefits'        => decodeStringList($row['benefits']),
        ];
    }

    echo json_encode($formattedJobs, JSON_UNESCAPED_UNICODE);
} catch (PDOException $e) {
    error_log('Vemaro Job-Feed DB-Fehler (SQLSTATE: ' . (string) $e->getCode() . ').');
    serveFallbackJobs();
}
