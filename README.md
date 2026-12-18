# MUNDWERK – Der Sprach-Reisepass

Reise-Vokabeltrainer für die Amtssprachen der Welt. Läuft komplett offline.

- `src/` – Quellen: `shell-head.html` (Layout und CSS), `data/*.js` (Sprachen, Länder, Karte), `app.js` (App)
- `./build.sh` baut daraus
  - `mundwerk.html` – Einzeldatei zum lokalen Öffnen
  - `docs/` – installierbare Web-App (GitHub Pages: Branch `main`, Ordner `/docs`)

Der Fortschritt liegt nur im Browser (localStorage). Backups gehen über „Mehr → Exportieren“.

Karte: Natural Earth (gemeinfrei). Schriften: Space Grotesk und Space Mono (SIL Open Font License).
