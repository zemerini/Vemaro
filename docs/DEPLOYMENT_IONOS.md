# IONOS Deployment-Anleitung – Vemaro Website 2027

## Wichtiger Sicherheitshinweis vor dem ersten Live-Gang

> **Zugangsdaten rotieren:** In der älteren Git-Historie der vorherigen Version waren Zugangsdaten für die IONOS-MySQL-Datenbank sowie ein Standard-Admin-Passworthash in `handler/config.php` hinterlegt.
> 1. Ändern Sie das **MySQL-Passwort** im IONOS Kundencenter.
> 2. Vergeben Sie ein neues, starkes **Admin-Passwort** (mindestens 12 Zeichen).
> 3. Laden Sie `handler/config.php` nicht mehr mit Klartext-Passwörtern hoch.

## 1. Build lokal erzeugen

```bash
npm install
npm run build
```

Der fertige, deployment-fähige Ordner ist **`dist/`**. Laden Sie **ausschließlich den Inhalt von `dist/`** in das Webroot-Verzeichnis bei IONOS hoch – **nicht** `src/`, `node_modules/`, `.agents/`, `docs/`, `scripts/` oder `package.json`.

## 2. Konfiguration auf IONOS anlegen (`handler/config.local.php`)

Erstellen Sie auf dem IONOS-Server (oder lokal außerhalb von Git) die Datei `handler/config.local.php` anhand der Vorlage `handler/config.example.php`:

1. Tragen Sie die rotierten MySQL-Zugangsdaten ein (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`).
2. Generieren Sie lokal per Kommandozeile einen neuen Passwort-Hash für das Admin-Portal:
   ```bash
   php scripts/generate-admin-hash.php
   ```
3. Kopieren Sie die ausgegebene `define('ADMIN_PASSWORD_HASH', '...');`-Zeile in `handler/config.local.php`.
4. Prüfen Sie `MAIL_TO`, `MAIL_FROM` (`info@vemaro.de`) und `SITE_ORIGIN` (`https://vemaro.de`).
5. Achten Sie darauf, `handler/config.local.php` bei späteren Uploads **nicht** zu überschreiben.

> Hinweis zur Mail-Zustellung: Standardmäßig nutzt `handler/mail-helper.php` den IONOS-kompatiblen PHP-`mail()`-Transport mit Envelope-Sender `-finfo@vemaro.de`. Die Konstanten `SMTP_*` in `config.example.php` sind als Platzhalter vorbereitet, falls später auf authentifiziertes SMTP umgestellt werden soll (aktuell wird **kein** SMTP-Client ohne Bibliothek aktiviert).

### Trennung: Lokale Entwicklung vs. IONOS-Produktion

- **Lokal:** Mit `php scripts/setup-local-admin.php` wird eine nicht getrackte `handler/config.local.php` (Rechte `0600`) samt isolierter SQLite-Testdatenbank `storage/local-jobs.sqlite` eingerichtet. `dist/handler/config.php` liest diese Root-Konfiguration **ausschließlich auf `localhost` / `127.0.0.1`**, sodass sie bei `npm run build` erhalten bleibt und **niemals** in `dist/` oder auf IONOS landet.
- **Produktion (IONOS):** Legen Sie eine eigene `handler/config.local.php` direkt auf dem IONOS-Server mit `DB_DRIVER = 'mysql'` und den rotierten MySQL-Zugangsdaten an. Die SQLite-Option wird auf Nicht-Loopback-Hosts automatisch ignoriert.

## 3. Datenbank (falls noch nicht vorhanden)

- Prüfen Sie über phpMyAdmin bei IONOS, ob die Tabelle `jobs` bereits mit Ihren Live-Stellen existiert.
- **Bestehende Live-Daten nicht mit `schema.sql` überschreiben!** (`schema.sql` enthält `DROP TABLE IF EXISTS jobs;`.) Importieren Sie `schema.sql` nur bei einer komplett leeren Datenbank.
- Falls die Datenbank vorübergehend nicht erreichbar ist, liefert `jobs.php` automatisch `jobs.json` als Fallback aus.

## 4. Ordner- und Dateiberechtigungen

- Stellen Sie sicher, dass PHP in `storage/.ratelimit/` schreiben darf (typisch `0755` für Verzeichnisse).
- `storage/.htaccess`, `storage/.ratelimit/.htaccess`, `storage/.emails/.htaccess` und `uploads/.htaccess` sperren den direkten Webzugriff (`Require all denied`).
- Prüfen Sie, dass die HTTPS-Weiterleitung und `.htaccess` auf Ihrem IONOS-Tarif aktiv sind und `/vemaro-admin-portal.php` per HTTPS erreichbar ist.

## 5. Produktiv-Bereinigungsliste (Obsolete Dateien auf dem IONOS-Server)

Vor bzw. nach dem Upload von `dist/` sollten folgende **veraltete Dateien** manuell auf dem IONOS-Server geprüft und entfernt werden. **Löschen Sie bestehende Bewerbungsunterlagen niemals ungeprüft** – sichern oder prüfen Sie gesetzliche Aufbewahrungs- bzw. Löschpflichten vorab manuell!

| Pfad auf dem Server | Aktion | Hinweis |
| --- | --- | --- |
| `handler/process-application.php` | **Entfernen** | Veralteter Bewerbungs-Upload-Endpunkt (Sicherheits- & Produktanforderung) |
| `handler/generate-hash.php` | **Entfernen** | Öffentlich erreichbares Passwort-Hash-Skript; ersetzt durch CLI-only `scripts/generate-admin-hash.php` |
| `uploads/applications/` | **Manuell prüfen, ggf. nach Sicherung/Löschfrist leeren & entfernen** | Enthält ggf. reale alte Bewerbungsdateien (personenbezogene Daten) |
| `uploads/.emails/` | **Manuell prüfen & entfernen** | Alte Entwicklungs-Mail-Logs; nicht mehr verwendet |
| `uploads/.ratelimit/` | **Nach Umstellung auf `storage/.ratelimit/` entfernen** | Rate-Limiting liegt jetzt unter `storage/.ratelimit/` |
| `style.css`, `script.js` (Root) | **Entfernen** | Alte monolithische Frontend-Dateien; ersetzt durch `assets/main-*.css` & `assets/main-*.js` |
| `Bilder/ai_button.jpg` | **Entfernen** | Nicht mehr genutzter Admin-KI-Button |
| `Bilder/kasse.jpg`, `Bilder/ware.jpg`, `Bilder/lager.jpg`, `Bilder/reinigung.jpg` | **Optional entfernen** | Alte Stock-Bilder; im Redesign durch prozedurale 3D-Modelle & Architektur-SVGs ersetzt |

## 6. Offene Konfigurationen / Nicht im Repository enthalten

- `handler/config.local.php` (MySQL-Zugangsdaten + neuer `ADMIN_PASSWORD_HASH`) – muss manuell auf IONOS angelegt werden.
- Optionale SMTP-Zugangsdaten (`SMTP_*`), falls später auf authentifiziertes SMTP (z. B. via PHPMailer) umgestellt werden soll.
- SPF-/DKIM-Prüfung der Domain `vemaro.de` im IONOS-DNS, damit `mail()`-Nachrichten zuverlässig zugestellt werden.
