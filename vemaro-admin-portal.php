<?php
declare(strict_types=1);

/*
 * Vemaro – Admin-Portal zur Stellenverwaltung
 *
 * Nur Login/Logout (POST + CSRF), Stellen anlegen und Stellen löschen.
 * Keine Uploads, kein KI-Prompt-Generator, keine Debug- oder Pfadlecks.
 */

$cspNonce = base64_encode(random_bytes(16));

header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');
header(
    "Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self' 'nonce-{$cspNonce}'; "
    . "img-src 'self' data:; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self';"
);

require_once __DIR__ . '/handler/config.php';
require_once __DIR__ . '/handler/db.php';
require_once __DIR__ . '/handler/mail-helper.php';

const ADMIN_SESSION_TIMEOUT = 3600;
const LOGIN_RATE_WINDOW = 900;
const LOGIN_MAX_FAILURES = 5;
const ALLOWED_EMPLOYMENT_TYPES = ['Minijob', 'Teilzeit', 'Werkstudent', 'Vollzeit'];

function adminIsHttps(): bool
{
    return (
        (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') ||
        (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) ||
        (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https')
    );
}

function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function loadFailedLoginTimestamps(string $file, int $now, int $window): array
{
    if (!is_file($file)) {
        return [];
    }
    $fp = @fopen($file, 'r');
    if ($fp === false) {
        return [];
    }
    $timestamps = [];
    if (flock($fp, LOCK_SH)) {
        $raw = stream_get_contents($fp);
        $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        if (is_array($decoded)) {
            foreach ($decoded as $ts) {
                if (is_int($ts) && ($now - $ts) < $window) {
                    $timestamps[] = $ts;
                }
            }
        }
        flock($fp, LOCK_UN);
    }
    fclose($fp);
    return $timestamps;
}

function recordFailedLogin(string $file, int $now, int $window): int
{
    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return 0;
    }
    $count = 0;
    if (flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        $timestamps = [];
        if (is_array($decoded)) {
            foreach ($decoded as $ts) {
                if (is_int($ts) && ($now - $ts) < $window) {
                    $timestamps[] = $ts;
                }
            }
        }
        $timestamps[] = $now;
        $count = count($timestamps);
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string) json_encode(array_values($timestamps)));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
    return $count;
}

/**
 * Normalisiert eine mehrzeilige Textarea in eine bereinigte String-Liste.
 *
 * @return list<string>
 */
function parseLines(string $raw): array
{
    $normalized = str_replace(["\r\n", "\r"], "\n", str_replace("\x00", '', $raw));
    $parts = explode("\n", $normalized);
    $lines = [];
    foreach ($parts as $part) {
        $clean = trim($part);
        if ($clean !== '') {
            $lines[] = $clean;
        }
    }
    return $lines;
}

function destroyAdminSession(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            [
                'expires'  => time() - 42000,
                'path'     => $params['path'] ?: '/',
                'domain'   => $params['domain'] ?: '',
                'secure'   => (bool) $params['secure'],
                'httponly' => true,
                'samesite' => 'Lax',
            ]
        );
    }
    session_destroy();
}

// 1. Gehärtete Session starten
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'secure'   => adminIsHttps(),
    'httponly' => true,
    'samesite' => 'Lax',
]);
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// 2. Idle-Timeout prüfen
$now = time();
$loginNotice = '';
if (
    isset($_SESSION['admin_logged_in']) &&
    $_SESSION['admin_logged_in'] === true &&
    isset($_SESSION['admin_last_activity']) &&
    ($now - (int) $_SESSION['admin_last_activity']) > ADMIN_SESSION_TIMEOUT
) {
    destroyAdminSession();
    session_start();
    $loginNotice = 'Ihre Sitzung ist aus Sicherheitsgründen abgelaufen. Bitte melden Sie sich erneut an.';
}

// 3. CSRF-Token sicherstellen
if (empty($_SESSION['admin_csrf_token']) || !is_string($_SESSION['admin_csrf_token'])) {
    $_SESSION['admin_csrf_token'] = bin2hex(random_bytes(32));
}
$csrfToken = $_SESSION['admin_csrf_token'];

$configuredHash = trim((string) ADMIN_PASSWORD_HASH);
$isConfigured = ($configuredHash !== '');
$isLoggedIn = isset($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true;

$loginError = '';
$actionError = '';
$actionSuccess = '';

// Rate-Limit-Datei für Admin-Login
$rateLimitDir = __DIR__ . '/storage/.ratelimit';
$clientIp = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
$loginRateFile = $rateLimitDir . '/admin_login_' . hash('sha256', $clientIp) . '.json';
$hasRateLimitDir = vemaroEnsureProtectedDir($rateLimitDir);

// 4. POST-Aktionen (Login, Logout, Hinzufügen, Löschen)
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $action = (string) ($_POST['action'] ?? '');
    $postCsrf = (string) ($_POST['csrf_token'] ?? '');

    if ($postCsrf === '' || !hash_equals($csrfToken, $postCsrf)) {
        if ($isLoggedIn) {
            $actionError = 'Sicherheitstoken ungültig. Bitte laden Sie die Seite neu.';
        } else {
            $loginError = 'Sicherheitstoken ungültig. Bitte laden Sie die Seite neu.';
        }
    } elseif ($action === 'logout') {
        destroyAdminSession();
        header('Location: vemaro-admin-portal.php', true, 303);
        exit;
    } elseif ($action === 'login' && !$isLoggedIn) {
        if (!$isConfigured) {
            $loginError = 'Das Admin-Portal ist noch nicht konfiguriert.';
        } else {
            $failures = $hasRateLimitDir
                ? loadFailedLoginTimestamps($loginRateFile, $now, LOGIN_RATE_WINDOW)
                : [];

            if (count($failures) >= LOGIN_MAX_FAILURES) {
                $loginError = 'Zu viele fehlgeschlagene Anmeldeversuche. Bitte warten Sie 15 Minuten.';
            } else {
                $password = (string) ($_POST['password'] ?? '');
                if ($password !== '' && password_verify($password, $configuredHash)) {
                    if ($hasRateLimitDir && is_file($loginRateFile)) {
                        @unlink($loginRateFile);
                    }
                    session_regenerate_id(true);
                    $_SESSION['admin_logged_in'] = true;
                    $_SESSION['admin_last_activity'] = $now;
                    $_SESSION['admin_csrf_token'] = bin2hex(random_bytes(32));
                    $csrfToken = $_SESSION['admin_csrf_token'];
                    $isLoggedIn = true;
                } else {
                    if ($hasRateLimitDir) {
                        recordFailedLogin($loginRateFile, $now, LOGIN_RATE_WINDOW);
                    }
                    $loginError = 'Anmeldung fehlgeschlagen. Bitte prüfen Sie Ihr Passwort.';
                }
            }
        }
    }
}

if ($isLoggedIn) {
    $_SESSION['admin_last_activity'] = $now;
}

// 5. Datenbankverbindung prüfen
$db = $isLoggedIn ? getDbConnection() : null;
$dbOnline = ($db !== null);

// 6. Eingeloggte DB-Aktionen
$formValues = [
    'job_id'          => '',
    'title'           => '',
    'location'        => '',
    'workdays'        => 'Mo-Sa',
    'startDate'       => 'ab sofort',
    'employmentTypes' => ALLOWED_EMPLOYMENT_TYPES,
    'description'     => '',
    'tasks'           => '',
    'requirements'    => '',
    'benefits'        => '',
];

if (
    $isLoggedIn &&
    $dbOnline &&
    ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST' &&
    $actionError === ''
) {
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'delete') {
        $jobId = trim((string) ($_POST['job_id'] ?? ''));
        if (preg_match('/^[A-Z0-9\-]{3,50}$/', $jobId) !== 1) {
            $actionError = 'Ungültige Stellen-ID.';
        } else {
            try {
                $stmt = $db->prepare('DELETE FROM jobs WHERE id = :id');
                $stmt->execute(['id' => $jobId]);
                if ($stmt->rowCount() > 0) {
                    $actionSuccess = 'Die Stelle ' . $jobId . ' wurde erfolgreich gelöscht.';
                } else {
                    $actionError = 'Die angegebene Stelle wurde nicht gefunden.';
                }
            } catch (PDOException $e) {
                error_log('Vemaro Admin delete failed (SQLSTATE: ' . (string) $e->getCode() . ').');
                $actionError = 'Die Stelle konnte aufgrund eines Datenbankfehlers nicht gelöscht werden.';
            }
        }
    } elseif ($action === 'add') {
        $jobId = strtoupper(trim(str_replace("\x00", '', (string) ($_POST['job_id'] ?? ''))));
        $title = trim(str_replace("\x00", '', (string) ($_POST['title'] ?? '')));
        $location = trim(str_replace("\x00", '', (string) ($_POST['location'] ?? '')));
        $workdays = trim(str_replace("\x00", '', (string) ($_POST['workdays'] ?? '')));
        $startDate = trim(str_replace("\x00", '', (string) ($_POST['startDate'] ?? '')));
        $description = trim(str_replace("\x00", '', (string) ($_POST['description'] ?? '')));
        $tasksRaw = (string) ($_POST['tasks'] ?? '');
        $requirementsRaw = (string) ($_POST['requirements'] ?? '');
        $benefitsRaw = (string) ($_POST['benefits'] ?? '');

        $typesInput = $_POST['employmentTypes'] ?? [];
        $employmentTypes = [];
        $invalidType = false;
        if (is_array($typesInput)) {
            foreach ($typesInput as $item) {
                $candidate = trim((string) $item);
                if (!in_array($candidate, ALLOWED_EMPLOYMENT_TYPES, true)) {
                    $invalidType = true;
                    break;
                }
                if (!in_array($candidate, $employmentTypes, true)) {
                    $employmentTypes[] = $candidate;
                }
            }
        } else {
            $invalidType = true;
        }

        $tasks = parseLines($tasksRaw);
        $requirements = parseLines($requirementsRaw);
        $benefits = parseLines($benefitsRaw);

        $formValues = [
            'job_id'          => $jobId,
            'title'           => $title,
            'location'        => $location,
            'workdays'        => $workdays,
            'startDate'       => $startDate,
            'employmentTypes' => $employmentTypes,
            'description'     => $description,
            'tasks'           => $tasksRaw,
            'requirements'    => $requirementsRaw,
            'benefits'        => $benefitsRaw,
        ];

        if (preg_match('/^[A-Z0-9\-]{3,50}$/', $jobId) !== 1) {
            $actionError = 'Die Referenz-ID darf nur aus Großbuchstaben, Zahlen und Bindestrichen bestehen (3 bis 50 Zeichen).';
        } elseif ($title === '' || mb_strlen($title, 'UTF-8') < 2 || mb_strlen($title, 'UTF-8') > 255) {
            $actionError = 'Bitte geben Sie einen gültigen Job-Titel an (2 bis 255 Zeichen).';
        } elseif ($location === '' || mb_strlen($location, 'UTF-8') < 2 || mb_strlen($location, 'UTF-8') > 255) {
            $actionError = 'Bitte geben Sie einen gültigen Einsatzort an (2 bis 255 Zeichen).';
        } elseif ($workdays === '' || mb_strlen($workdays, 'UTF-8') > 100) {
            $actionError = 'Bitte geben Sie die Arbeitstage an (max. 100 Zeichen).';
        } elseif ($startDate === '' || mb_strlen($startDate, 'UTF-8') > 100) {
            $actionError = 'Bitte geben Sie ein Startdatum an (max. 100 Zeichen).';
        } elseif ($invalidType || empty($employmentTypes)) {
            $actionError = 'Bitte wählen Sie mindestens eine gültige Anstellungsart.';
        } elseif (mb_strlen($description, 'UTF-8') < 10 || mb_strlen($description, 'UTF-8') > 4000) {
            $actionError = 'Bitte geben Sie eine Kurzbeschreibung an (10 bis 4000 Zeichen).';
        } elseif (empty($tasks) || count($tasks) > 30) {
            $actionError = 'Bitte geben Sie zwischen 1 und 30 Aufgaben an (eine pro Zeile).';
        } elseif (empty($requirements) || count($requirements) > 30) {
            $actionError = 'Bitte geben Sie zwischen 1 und 30 Anforderungen an (eine pro Zeile).';
        } elseif (empty($benefits) || count($benefits) > 30) {
            $actionError = 'Bitte geben Sie zwischen 1 und 30 Vorteile an (einen pro Zeile).';
        } else {
            try {
                $stmtCheck = $db->prepare('SELECT COUNT(*) FROM jobs WHERE id = :id');
                $stmtCheck->execute(['id' => $jobId]);
                if ((int) $stmtCheck->fetchColumn() > 0) {
                    $actionError = 'Eine Stelle mit der Referenz-ID ' . $jobId . ' existiert bereits.';
                } else {
                    $stmtInsert = $db->prepare(
                        'INSERT INTO jobs (id, title, location, workdays, startDate, employmentTypes, description, tasks, requirements, benefits)
                         VALUES (:id, :title, :location, :workdays, :startDate, :employmentTypes, :description, :tasks, :requirements, :benefits)'
                    );
                    $stmtInsert->execute([
                        'id'              => $jobId,
                        'title'           => $title,
                        'location'        => $location,
                        'workdays'        => $workdays,
                        'startDate'       => $startDate,
                        'employmentTypes' => json_encode($employmentTypes, JSON_UNESCAPED_UNICODE),
                        'description'     => $description,
                        'tasks'           => json_encode($tasks, JSON_UNESCAPED_UNICODE),
                        'requirements'    => json_encode($requirements, JSON_UNESCAPED_UNICODE),
                        'benefits'        => json_encode($benefits, JSON_UNESCAPED_UNICODE),
                    ]);

                    $actionSuccess = 'Die Stelle „' . $title . '“ wurde erfolgreich veröffentlicht.';
                    $formValues = [
                        'job_id'          => '',
                        'title'           => '',
                        'location'        => '',
                        'workdays'        => 'Mo-Sa',
                        'startDate'       => 'ab sofort',
                        'employmentTypes' => ALLOWED_EMPLOYMENT_TYPES,
                        'description'     => '',
                        'tasks'           => '',
                        'requirements'    => '',
                        'benefits'        => '',
                    ];
                }
            } catch (PDOException $e) {
                error_log('Vemaro Admin insert failed (SQLSTATE: ' . (string) $e->getCode() . ').');
                $actionError = 'Die Stelle konnte aufgrund eines Datenbankfehlers nicht gespeichert werden.';
            }
        }
    }
}

// 7. Aktive Stellen laden
$jobsList = [];
if ($isLoggedIn && $dbOnline) {
    try {
        $stmt = $db->query('SELECT id, title, location, workdays, startDate FROM jobs ORDER BY created_at DESC');
        $jobsList = $stmt->fetchAll();
    } catch (PDOException $e) {
        error_log('Vemaro Admin list failed (SQLSTATE: ' . (string) $e->getCode() . ').');
        $actionError = 'Stellenangebote konnten derzeit nicht aus der Datenbank geladen werden.';
    }
}
?>
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex, nofollow">
    <title>Vemaro Admin-Portal – Stellenverwaltung</title>
    <link rel="icon" type="image/svg+xml" href="brand/favicon.svg">
    <link rel="stylesheet" href="assets/css/admin.css">
</head>
<body class="admin-body">

<?php if (!$isLoggedIn): ?>
    <main class="admin-auth-wrap">
        <section class="admin-card admin-auth-card" aria-labelledby="adminLoginHeading">
            <a href="index.html" class="admin-brand-link" aria-label="Zur Vemaro Startseite">
                <img src="brand/vemaro-logo.svg" alt="Vemaro" class="admin-logo" width="144" height="36">
            </a>

            <h1 id="adminLoginHeading" class="admin-auth-title">Admin-Portal</h1>
            <p class="admin-auth-subtitle">Stellenangebote verwalten</p>

            <?php if ($loginNotice !== ''): ?>
                <div class="admin-alert admin-alert--info" role="status"><?php echo e($loginNotice); ?></div>
            <?php endif; ?>

            <?php if (!$isConfigured): ?>
                <div class="admin-alert admin-alert--warning" role="alert">
                    <strong>Ersteinrichtung erforderlich</strong>
                    <p>Der Zugang ist deaktiviert, solange kein Passwort-Hash konfiguriert wurde.</p>
                    <ol class="admin-setup-list">
                        <li>Führen Sie lokal <code>php scripts/generate-admin-hash.php</code> aus.</li>
                        <li>Kopieren Sie <code>handler/config.example.php</code> nach <code>handler/config.local.php</code>.</li>
                        <li>Tragen Sie den erzeugten Hash bei <code>ADMIN_PASSWORD_HASH</code> ein (alternativ über die Umgebungsvariable <code>VEMARO_ADMIN_PASSWORD_HASH</code>).</li>
                    </ol>
                </div>
            <?php else: ?>
                <?php if ($loginError !== ''): ?>
                    <div class="admin-alert admin-alert--error" role="alert"><?php echo e($loginError); ?></div>
                <?php endif; ?>

                <form method="post" action="vemaro-admin-portal.php" class="admin-form" novalidate>
                    <input type="hidden" name="action" value="login">
                    <input type="hidden" name="csrf_token" value="<?php echo e($csrfToken); ?>">

                    <div class="admin-field">
                        <label for="adminPassword" class="admin-label">Passwort</label>
                        <input
                            type="password"
                            id="adminPassword"
                            name="password"
                            class="admin-input"
                            autocomplete="current-password"
                            required
                            autofocus
                        >
                    </div>

                    <button type="submit" class="admin-btn admin-btn--primary admin-btn--full">Anmelden</button>
                </form>
            <?php endif; ?>

            <p class="admin-back-link">
                <a href="index.html">Zurück zur Website</a>
            </p>
        </section>
    </main>
<?php else: ?>
    <header class="admin-topbar">
        <div class="admin-topbar-inner">
            <div class="admin-topbar-brand">
                <a href="index.html" class="admin-brand-link" aria-label="Zur Vemaro Startseite">
                    <img src="brand/vemaro-logo.svg" alt="Vemaro" class="admin-logo" width="132" height="33">
                </a>
                <span class="admin-topbar-divider" aria-hidden="true"></span>
                <span class="admin-topbar-label">Admin-Portal</span>
            </div>

            <div class="admin-topbar-actions">
                <a href="karriere.html" class="admin-link-muted">Karriereseite ansehen</a>
                <form method="post" action="vemaro-admin-portal.php" class="admin-inline-form">
                    <input type="hidden" name="action" value="logout">
                    <input type="hidden" name="csrf_token" value="<?php echo e($csrfToken); ?>">
                    <button type="submit" class="admin-btn admin-btn--secondary">Abmelden</button>
                </form>
            </div>
        </div>
    </header>

    <main class="admin-container">
        <div class="admin-page-header">
            <div>
                <h1 class="admin-page-title">Stellenangebote verwalten</h1>
                <p class="admin-page-subtitle">Neue Positionen veröffentlichen oder bestehende Ausschreibungen entfernen.</p>
            </div>
            <div class="admin-status-badge <?php echo $dbOnline ? 'admin-status-badge--online' : 'admin-status-badge--offline'; ?>" role="status">
                <span class="admin-status-dot" aria-hidden="true"></span>
                <span><?php echo $dbOnline ? 'Datenbank verbunden' : 'Datenbank offline (Fallback aktiv)'; ?></span>
            </div>
        </div>

        <?php if ($actionError !== ''): ?>
            <div class="admin-alert admin-alert--error" role="alert"><?php echo e($actionError); ?></div>
        <?php endif; ?>
        <?php if ($actionSuccess !== ''): ?>
            <div class="admin-alert admin-alert--success" role="status"><?php echo e($actionSuccess); ?></div>
        <?php endif; ?>

        <?php if (!$dbOnline): ?>
            <section class="admin-card admin-card--notice" aria-labelledby="dbOfflineTitle">
                <h2 id="dbOfflineTitle" class="admin-section-title">Keine Datenbankverbindung</h2>
                <p>Die MySQL-Datenbank ist derzeit nicht konfiguriert oder nicht erreichbar. Zum Bearbeiten von Stellenangeboten ist eine aktive Verbindung erforderlich.</p>
                <p class="admin-fallback-note">Hinweis: Die Datei <code>jobs.json</code> bleibt auf der öffentlichen Karriereseite weiterhin schreibgeschützt als Fallback aktiv.</p>

                <div class="admin-setup-box">
                    <h3>Einrichtung auf IONOS</h3>
                    <ol class="admin-setup-list">
                        <li>Legen Sie im IONOS Kundencenter eine MySQL-Datenbank an.</li>
                        <li>Importieren Sie die Tabellenstruktur aus <code>schema.sql</code> über phpMyAdmin.</li>
                        <li>Kopieren Sie <code>handler/config.example.php</code> nach <code>handler/config.local.php</code> und tragen Sie die Zugangsdaten ein (alternativ über die Umgebungsvariablen <code>VEMARO_DB_*</code>).</li>
                    </ol>
                </div>
            </section>
        <?php else: ?>
            <div class="admin-grid">
                <section class="admin-card" aria-labelledby="activeJobsHeading">
                    <h2 id="activeJobsHeading" class="admin-section-title">
                        Aktive Stellenangebote
                        <span class="admin-count-pill"><?php echo count($jobsList); ?></span>
                    </h2>

                    <?php if (empty($jobsList)): ?>
                        <p class="admin-empty-state">Derzeit sind keine Stellen in der Datenbank hinterlegt.</p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table">
                                <thead>
                                    <tr>
                                        <th scope="col">ID</th>
                                        <th scope="col">Titel</th>
                                        <th scope="col">Einsatzort</th>
                                        <th scope="col" class="admin-col-actions">Aktion</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($jobsList as $job): ?>
                                        <tr>
                                            <td class="admin-cell-id"><?php echo e($job['id']); ?></td>
                                            <td class="admin-cell-title"><?php echo e($job['title']); ?></td>
                                            <td class="admin-cell-muted"><?php echo e(mb_strimwidth((string) $job['location'], 0, 52, '…', 'UTF-8')); ?></td>
                                            <td class="admin-col-actions">
                                                <form method="post" action="vemaro-admin-portal.php" class="admin-delete-form">
                                                    <input type="hidden" name="action" value="delete">
                                                    <input type="hidden" name="csrf_token" value="<?php echo e($csrfToken); ?>">
                                                    <input type="hidden" name="job_id" value="<?php echo e($job['id']); ?>">
                                                    <button
                                                        type="button"
                                                        class="admin-btn admin-btn--danger admin-delete-btn"
                                                        data-job-id="<?php echo e($job['id']); ?>"
                                                        data-job-title="<?php echo e($job['title']); ?>"
                                                    >Löschen</button>
                                                </form>
                                            </td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                </section>

                <section class="admin-card" aria-labelledby="addJobHeading">
                    <h2 id="addJobHeading" class="admin-section-title">Neue Stelle veröffentlichen</h2>

                    <form method="post" action="vemaro-admin-portal.php" class="admin-form" novalidate>
                        <input type="hidden" name="action" value="add">
                        <input type="hidden" name="csrf_token" value="<?php echo e($csrfToken); ?>">

                        <div class="admin-form-row">
                            <div class="admin-field">
                                <label for="jobId" class="admin-label">Referenz-ID *</label>
                                <input
                                    type="text"
                                    id="jobId"
                                    name="job_id"
                                    class="admin-input"
                                    placeholder="z. B. JOB-WV-004"
                                    pattern="[A-Za-z0-9\-]{3,50}"
                                    maxlength="50"
                                    required
                                    value="<?php echo e($formValues['job_id']); ?>"
                                >
                                <span class="admin-hint">Großbuchstaben, Ziffern und Bindestriche (3–50 Zeichen).</span>
                            </div>

                            <div class="admin-field">
                                <label for="title" class="admin-label">Job-Titel *</label>
                                <input
                                    type="text"
                                    id="title"
                                    name="title"
                                    class="admin-input"
                                    placeholder="z. B. Warenverräumer (m/w/d)"
                                    maxlength="255"
                                    required
                                    value="<?php echo e($formValues['title']); ?>"
                                >
                            </div>
                        </div>

                        <div class="admin-form-row">
                            <div class="admin-field">
                                <label for="location" class="admin-label">Einsatzort *</label>
                                <input
                                    type="text"
                                    id="location"
                                    name="location"
                                    class="admin-input"
                                    placeholder="z. B. Bremen und Umgebung"
                                    maxlength="255"
                                    required
                                    value="<?php echo e($formValues['location']); ?>"
                                >
                            </div>

                            <div class="admin-field">
                                <label for="workdays" class="admin-label">Arbeitstage *</label>
                                <input
                                    type="text"
                                    id="workdays"
                                    name="workdays"
                                    class="admin-input"
                                    placeholder="z. B. Mo-Sa"
                                    maxlength="100"
                                    required
                                    value="<?php echo e($formValues['workdays']); ?>"
                                >
                            </div>
                        </div>

                        <div class="admin-field">
                            <label for="startDate" class="admin-label">Startdatum *</label>
                            <input
                                type="text"
                                id="startDate"
                                name="startDate"
                                class="admin-input"
                                placeholder="z. B. ab sofort"
                                maxlength="100"
                                required
                                value="<?php echo e($formValues['startDate']); ?>"
                            >
                        </div>

                        <fieldset class="admin-fieldset">
                            <legend class="admin-label">Anstellungsarten *</legend>
                            <div class="admin-checkbox-group">
                                <?php foreach (ALLOWED_EMPLOYMENT_TYPES as $type): ?>
                                    <?php $checked = in_array($type, $formValues['employmentTypes'], true); ?>
                                    <label class="admin-checkbox">
                                        <input
                                            type="checkbox"
                                            name="employmentTypes[]"
                                            value="<?php echo e($type); ?>"
                                            <?php echo $checked ? 'checked' : ''; ?>
                                        >
                                        <span><?php echo e($type); ?></span>
                                    </label>
                                <?php endforeach; ?>
                            </div>
                        </fieldset>

                        <div class="admin-field">
                            <label for="description" class="admin-label">Kurzbeschreibung *</label>
                            <textarea
                                id="description"
                                name="description"
                                class="admin-textarea"
                                rows="3"
                                maxlength="4000"
                                placeholder="Kurze Beschreibung der Position…"
                                required
                            ><?php echo e($formValues['description']); ?></textarea>
                        </div>

                        <div class="admin-field">
                            <label for="tasks" class="admin-label">Aufgaben (eine pro Zeile) *</label>
                            <textarea
                                id="tasks"
                                name="tasks"
                                class="admin-textarea"
                                rows="4"
                                placeholder="Verräumen von Waren&#10;Pflege der Regalflächen"
                                required
                            ><?php echo e($formValues['tasks']); ?></textarea>
                        </div>

                        <div class="admin-field">
                            <label for="requirements" class="admin-label">Anforderungen (eine pro Zeile) *</label>
                            <textarea
                                id="requirements"
                                name="requirements"
                                class="admin-textarea"
                                rows="4"
                                placeholder="Teamfähigkeit und Zuverlässigkeit&#10;Körperliche Belastbarkeit"
                                required
                            ><?php echo e($formValues['requirements']); ?></textarea>
                        </div>

                        <div class="admin-field">
                            <label for="benefits" class="admin-label">Vorteile (einer pro Zeile) *</label>
                            <textarea
                                id="benefits"
                                name="benefits"
                                class="admin-textarea"
                                rows="4"
                                placeholder="Faire und pünktliche Bezahlung&#10;Unbefristeter Arbeitsvertrag"
                                required
                            ><?php echo e($formValues['benefits']); ?></textarea>
                        </div>

                        <button type="submit" class="admin-btn admin-btn--primary admin-btn--full">Stelle veröffentlichen</button>
                    </form>
                </section>
            </div>
        <?php endif; ?>
    </main>

    <dialog id="deleteConfirmDialog" class="admin-dialog" aria-labelledby="deleteDialogTitle" aria-describedby="deleteDialogDesc">
        <div class="admin-dialog-body">
            <h2 id="deleteDialogTitle" class="admin-dialog-title">Stelle unwiderruflich löschen?</h2>
            <p id="deleteDialogDesc" class="admin-dialog-text">
                Möchten Sie die Ausschreibung <strong id="deleteJobTitleText"></strong> (<span id="deleteJobIdText"></span>) wirklich entfernen?
            </p>
            <div class="admin-dialog-actions">
                <button type="button" class="admin-btn admin-btn--secondary" id="cancelDeleteBtn" autofocus>Abbrechen</button>
                <button type="button" class="admin-btn admin-btn--danger-solid" id="confirmDeleteBtn">Endgültig löschen</button>
            </div>
        </div>
    </dialog>

    <script nonce="<?php echo e($cspNonce); ?>">
    (function () {
        'use strict';

        var dialog = document.getElementById('deleteConfirmDialog');
        if (!dialog || typeof dialog.showModal !== 'function') {
            return;
        }

        var jobIdText = document.getElementById('deleteJobIdText');
        var jobTitleText = document.getElementById('deleteJobTitleText');
        var cancelBtn = document.getElementById('cancelDeleteBtn');
        var confirmBtn = document.getElementById('confirmDeleteBtn');
        var activeForm = null;
        var lastTrigger = null;

        document.querySelectorAll('.admin-delete-btn').forEach(function (button) {
            button.addEventListener('click', function () {
                activeForm = button.closest('form');
                lastTrigger = button;
                if (jobIdText) {
                    jobIdText.textContent = button.getAttribute('data-job-id') || '';
                }
                if (jobTitleText) {
                    jobTitleText.textContent = button.getAttribute('data-job-title') || '';
                }
                dialog.showModal();
            });
        });

        if (cancelBtn) {
            cancelBtn.addEventListener('click', function () {
                dialog.close();
            });
        }

        if (confirmBtn) {
            confirmBtn.addEventListener('click', function () {
                if (activeForm) {
                    var formToSubmit = activeForm;
                    activeForm = null;
                    dialog.close();
                    formToSubmit.submit();
                }
            });
        }

        dialog.addEventListener('click', function (event) {
            if (event.target !== dialog) {
                return;
            }
            var rect = dialog.getBoundingClientRect();
            var inside = (
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom
            );
            if (!inside) {
                dialog.close();
            }
        });

        dialog.addEventListener('close', function () {
            if (lastTrigger && typeof lastTrigger.focus === 'function') {
                lastTrigger.focus();
            }
            lastTrigger = null;
        });
    })();
    </script>
<?php endif; ?>

</body>
</html>
