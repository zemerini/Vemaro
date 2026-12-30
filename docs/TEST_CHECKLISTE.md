# Manuelle Test-Checkliste – Vemaro Redesign 2027

Diese Checkliste dient dem Projektinhaber für die Abnahme nach dem Build bzw. nach dem Deployment auf IONOS. Es wurden bewusst keine Live-Tests, keine echten E-Mails und keine Datenbank-Mutationen automatisiert ausgeführt.

## 1. Darstellung & Responsivität

- [ ] **Startseite (`index.html`)** auf Desktop (1440px, 1920px, Ultrawide), Laptop (1280px), Tablet (768px/1024px) und Smartphone (375px/390px) prüfen.
- [ ] Hero-Überschrift *„Wenn Personal fehlt, sind wir da.“* ist sofort lesbar (kein leerer Screen, kein blockierender Loader).
- [ ] Auf Desktop überlagert die rechte 3D-Szene **nicht** den linken Textblock.
- [ ] Auf Mobilgeräten erscheinen die klaren Architektur-SVGs ohne abgeschnittene Ränder oder horizontales Scrollen.
- [ ] Footer zeigt `vemaro-logo-light.svg`, `Impressum`, `Datenschutz` und die dezente Signatur *„Website by Leard Mucolli“* sauber proportioniert.

## 2. 3D-Erlebnis, Scrollen & Barrierefreiheit

- [ ] Kapitel 01 → 06 vorwärts **und** rückwärts scrollen: Gebäude öffnet sich, Kassenband bewegt sich, Regale füllen sich, Kartons/Hubwagen richten sich aus, Bodenreinigungsmaschine zieht Glanzspur, Übersicht zieht zurück.
- [ ] Vertikale Scroll-Timeline rechts (`01`–`04`, Desktop) bzw. kompakte Bottom-Leiste (Mobil) erscheint nur innerhalb des Storyboards, füllt sich sauber in Electric Blue und springt zu den jeweiligen Leistungsbereichen.
- [ ] Mit aktivierter Betriebssystem-Einstellung **„Bewegung reduzieren“ (`prefers-reduced-motion: reduce`)**: kein WebGL-Bewegungsablauf, stattdessen ruhige SVG-Ansichten.
- [ ] Mit **Tastatur** (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`) durch Header, Skip-Link, mobiles `<dialog>`-Menü, Formulare und Job-Akkordeons navigieren. Fokusrahmen sind deutlich sichtbar.
- [ ] Im DevTools-Network-Tab prüfen: **keine** Anfragen an `fonts.googleapis.com` oder `fonts.gstatic.com`.
- [ ] Auf `kontakt.html`, `karriere.html`, `ueber-uns.html`, `impressum.html` und `datenschutz.html` wird **kein** `vendor-three`- oder `vendor-gsap`-Chunk geladen.

## 3. Leistungen & Über uns

- [ ] `leistungen.html`: Alle vier Bereiche zeigen jeweils ihre eigene animierte 3D-Szene (Desktop & Mobil über den gemeinsamen Scissor-WebGL-Kontext) bzw. bei `prefers-reduced-motion` / ohne WebGL die passende SVG-Illustration.
- [ ] Klick auf *„Kassenkräfte anfragen“* (bzw. Warenverräumung, Lagerhelfer, Reinigungskräfte) öffnet `kontakt.html?service=...` mit passender Vorauswahl im Dropdown.
- [ ] `ueber-uns.html`: Alle Angaben (Bremen, Goosestraße 71, 4 Bereiche, Kontakt) stimmen sachlich.

## 4. Karriere & direkte E-Mail-Bewerbung

- [ ] `karriere.html`: Es existiert **kein** Bewerbungsformular und **kein** Datei-Upload-Feld.
- [ ] Offene Stellen aus `jobs.php` werden geladen (`JOB-WV-001`, `JOB-KA-002`, `JOB-LA-003` bzw. Live-DB-Stellen).
- [ ] Akkordeons öffnen und schließen sauber per Maus und Tastatur.
- [ ] Klick auf *„Per E-Mail bewerben“* öffnet das E-Mail-Programm mit Empfänger `info@vemaro.de` und vorbefülltem Betreff *„Bewerbung als [Stellenbezeichnung] – Vemaro“*.
- [ ] Klick auf *„E-Mail kopieren“* kopiert `info@vemaro.de` und zeigt eine Rückmeldung an.
- [ ] Leerzustand prüfen (wenn keine Stellen aktiv sind, wird auf Initiativbewerbung per E-Mail verwiesen).

## 5. Kontaktformular (mit & ohne JavaScript)

- [ ] Mit JavaScript: Leeres Absenden markiert Pflichtfelder, setzt Fokus auf das erste fehlerhafte Feld und zeigt klare deutsche Fehlermeldungen.
- [ ] Gültige Testanfrage auf IONOS absenden → Weiterleitung auf `danke.html?type=kontakt`, E-Mail kommt bei `info@vemaro.de` an (mit korrekten Umlauten und `Reply-To`), Absender erhält die Bestätigungsmail.
- [ ] Ohne JavaScript (in DevTools deaktivieren): Absenden postet regulär an `handler/process-contact.php` und leitet per `303` auf `danke.html?type=kontakt` weiter.
- [ ] Fehlerfall (z. B. ungültige E-Mail) zeigt eine verständliche Meldung ohne technische Stack-Traces.

## 6. Admin-Portal (`vemaro-admin-portal.php`)

- [ ] Ohne `handler/config.local.php`: Zeigt saubere Einrichtungs-Anleitung ohne Passwort-Exposure.
- [ ] Mit `handler/config.local.php`: Login mit neuem Admin-Passwort funktioniert; falsches Passwort wird nach 5 Fehlversuchen temporär gedrosselt.
- [ ] Neue Teststelle anlegen → erscheint auf `karriere.html`.
- [ ] Teststelle über den `<dialog>`-Bestätigungsdialog wieder löschen → verschwindet auf `karriere.html`.
- [ ] Abmelden funktioniert über POST+CSRF-Button.
- [ ] Kein Upload-Bereich, kein KI-Button und keine `file:///`-Links mehr vorhanden.

## 7. Server-Sicherheit & Bereinigung auf IONOS

- [ ] Direkter Aufruf von `/handler/process-application.php` liefert `404 Not Found`.
- [ ] Direkter Aufruf von `/handler/generate-hash.php` liefert `404 Not Found`.
- [ ] Direkter Aufruf von `/handler/config.php`, `/handler/config.local.php`, `/storage/`, `/uploads/` und `/schema.sql` liefert `403 Forbidden` oder `404`.
- [ ] Direkter Aufruf von `/jobs.php` liefert gültiges JSON.
