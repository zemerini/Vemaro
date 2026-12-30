# Architektur – Vemaro Website Redesign 2027

## Überblick

Die überarbeitete Website von **Vemaro GbR** verbindet eine moderne, zurückhaltende Unternehmensidentität mit einem statisch ausgelieferten Multi-Page-Frontend (Vite) und einem gehärteten, IONOS-kompatiblen PHP-Backend. Auf der Produktionsebene ist **kein dauerhaft laufender Node.js-Server** erforderlich.

```text
├── index.html, leistungen.html, ueber-uns.html, karriere.html,
│   kontakt.html, danke.html, impressum.html, datenschutz.html
├── src/
│   ├── css/            # Modulares Design-System (tokens, base, layout, components, pages, alignment, motion)
│   └── js/
│       ├── main.js     # Font-Imports, CSS-Bundle, Navigation, seitenbasiertes Code-Splitting
│       ├── nav.js      # Header-Scrollzustand & natives <dialog>-Menü
│       ├── contact.js  # Service-Vorauswahl, CSRF, Validierung, AJAX + nativer POST-Fallback
│       ├── career.js   # Dynamischer Job-Feed (jobs.php) + E-Mail-Bewerbung (mailto + Kopierbutton)
│       ├── pages/      # Seitenmodule (home, services, career, contact, static)
│       ├── webgl/      # Three.js r188 Architekturmodell, 4 Servicemodelle, ServicePreview, Capabilities
│       └── motion/     # GSAP 3.15 ScrollTrigger Storyboard (bidirektional, ohne Scroll-Hijacking)
├── public/
│   ├── brand/          # Modernisierte SVG-Logos, Favicon & 5 isometrische Architektur-SVGs
│   ├── assets/css/     # Eigenständiges Stylesheet für das Admin-Portal (admin.css)
│   ├── robots.txt
│   └── sitemap.xml
├── handler/            # PHP-Endpunkte (config, config.example, db, mail-helper, csrf-token, process-contact)
├── storage/            # Geschützter Laufzeitordner (.ratelimit/, lokales .emails/ nur auf localhost)
├── uploads/            # Abgesicherter Deny-All-Schutzordner (keine aktiven Uploads mehr)
├── scripts/            # CLI-Hilfsskripte (werden NICHT nach dist/ kopiert)
├── jobs.php / jobs.json / schema.sql / vemaro-admin-portal.php
├── Bilder/Logo.png                  # Erhaltenes Original-Markenasset
└── dist/               # Deployment-fertiger Build-Ordner für IONOS
```

## Design-System & Markenauftritt

- **Farbsystem:** Porcelain White (`#FAFBFD`), Pure White (`#FFFFFF`), Ice Silver (`#E9EDF3`), Carbon Black (`#12151B`), Slate Grey (`#626B79` / `#4A5362` für WCAG-AA-Kontrast), Electric Blue (`#245BFF`), Deep Blue (`#133BC4`).
- **Typografie:** Lokal gebündelte WOFF2-Schriften über `@fontsource-variable/plus-jakarta-sans` (Display), `@fontsource/ibm-plex-sans` (Fließtext) und `@fontsource/cormorant-garamond` Italic (dezente Designer-Signatur im Footer) – **keine externen Google-Fonts-Anfragen**.
- **Logo & Signatur:** Behutsam modernisierte Vektor-Varianten (`brand/vemaro-logo.svg`, `brand/vemaro-logo-light.svg`, `brand/vemaro-mark.svg`, `brand/favicon.svg`); Originaldatei `Bilder/Logo.png` bleibt erhalten. Im Footer aller öffentlichen Seiten steht die dezente Signatur *„Website by Leard Mucolli“*.

## 3D-Erlebnis & Performance-Strategie

- **Leitidee:** *„Eine Arbeitswelt. Vier Bereiche.“*
- **Umsetzung:** Ein zusammenhängendes, prozedural generiertes Architektur-Miniaturmodell (Three.js r188, `RoundedBoxGeometry`, `RoomEnvironment` PMREM-Studiobeleuchtung, `ACESFilmicToneMapping`, `InstancedMesh` für Regalware) integriert alle vier Bereiche:
  1. Kassenkräfte (Förderband, Scanner-Impuls, Terminal, Belegdrucker, Produkte)
  2. Warenverräumung (Modulare Regale mit sich einsortierenden Artikeln)
  3. Lagerhelfer (Hochregal, Euro-Paletten, Kartons, Hubwagen)
  4. Reinigungskräfte (Scheuersaugmaschine mit rotierenden Bürsten & Glanzspur)
- **Code-Splitting:** `vendor-three` und `vendor-gsap` werden ausschließlich auf `index.html` und (ohne GSAP-Storyboard) `leistungen.html` dynamisch nachgeladen. Kontakt-, Karriere-, Über-uns- und Rechtsseiten laden kein 3D-Bundle.
- **Fallback & Barrierefreiheit:** Bei deaktiviertem/nicht verfügbarem WebGL, `prefers-reduced-motion: reduce` oder schmalen Mobilgeräten greifen die fünf eigens gestalteten isometrischen Architektur-SVGs (`public/brand/illustrations/`). Native Tastatur- und Scrollsteuerung bleiben jederzeit unangetastet.
- **Ressourcenschonung:** Adaptives Pixelverhältnis (`<= 2` Desktop, `<= 1.5` Tablet, `<= 1.25` schwach), `visibilitychange`- und `IntersectionObserver`-Pause, Leerlauf-Drosselung sowie `webglcontextlost`-Wiederherstellung.

## Backend & Sicherheit

- **Entfernte Bewerbungs-Uploads:** Es gibt auf der Website kein Upload-Formular und keinen Upload-Endpunkt mehr. Bewerbungen erfolgen ausschließlich direkt per E-Mail an `info@vemaro.de`.
- **Stellenverwaltung:** `jobs.php` liefert aktive Stellen primär aus MySQL und fällt bei Offline-Datenbank automatisch auf `jobs.json` zurück. `vemaro-admin-portal.php` unterstützt ausschließlich Anmeldung, Stellen anlegen und Stellen löschen (mit POST+CSRF-Logout, Rate-Limit, `session_regenerate_id(true)`, nativem `<dialog>` und CSP-Nonce).
- **Konfiguration:** Zugangsdaten und Admin-Passworthash sind vollständig aus dem Repository entfernt und werden über `handler/config.local.php` (nicht in Git) oder Umgebungsvariablen (`VEMARO_*`) geladen.
- **Kontaktanfrage:** `handler/process-contact.php` unterstützt sowohl AJAX (JSON) als auch klassischen Formular-POST ohne JavaScript (`303`-Redirect) mit CSRF/Origin-Schutz, Honeypot, IP-Rate-Limit, Duplikatsperre, strikter `service`-Allowlist und CRLF-Schutz.

## Genutzte GitHub-Skills (`.agents/skills/`)

Alle externen Skills wurden vorab geprüft (Inhalt, Quelle, Lizenz) und lokal ohne Ausführungs-Skripte eingebunden. `.agents/` wird **nicht** in `dist/` kopiert.

| Skill | Quelle | Lizenz | Beitrag im Projekt |
| --- | --- | --- | --- |
| `frontend-design` | `anthropics/skills` | Apache-2.0 | Gestalterische Leitlinien, Zurückhaltung, Vermeidung von KI-Klischees, bewusste Typografie & Asymmetrie |
| `threejs-fundamentals`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-animation`, `threejs-performance` | `CloudAI-X/threejs-skills` | MIT | Three.js-r188-API-Sicherheit (`PCFShadowMap`, `THREE.Timer`, `RoomEnvironment`), `RoundedBoxGeometry`, `InstancedMesh`, Entsorgung & Render-Budget |
| `gsap-scrolltrigger` | `greensock/gsap-skills` | MIT | Saubere `ScrollTrigger`-Registrierung, bidirektionales Scrub, `gsap.matchMedia()` und font-ready Refresh |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Upstream-Snapshot | Prüfliste für Barrierefreiheit, Semantik, Fokusführung, Formulare und UI-Qualität |

Zusätzlich wurden lokale **Modern Web Guidance**-Leitfäden (`accessibility`, `forms`, `motion`, `performance`) berücksichtigt (u. a. `:user-invalid`, nativer `<dialog>`, `prefers-reduced-motion`-Opt-in, `no-cache` statt `no-store` für HTML/bfcache).
