# MUNDWERK – Der Sprach-Reisepass

Reise-Vokabeltrainer für die Amtssprachen der Welt. Läuft komplett offline.

- `src/` – Quellen: `shell-head.html` (Layout und CSS), `data/*.js` (Sprachen, Länder, Karte), `app.js` (App)
- `./build.sh` baut daraus
  - `mundwerk.html` – Einzeldatei zum lokalen Öffnen
  - `docs/` – installierbare Web-App (GitHub Pages: Branch `main`, Ordner `/docs`)

Der Fortschritt liegt nur im Browser (localStorage). Backups gehen über „Mehr → Exportieren“.

Karte: Natural Earth (gemeinfrei). Schriften: Space Grotesk und Space Mono (SIL Open Font License).

## Weltküche (`docs/weltkueche/`)

Eigene Web-App im selben Repo: Gerichte und Drinks aus aller Welt. Kein Build nötig.

- `neue-gerichte.txt` – **hier kommen neue Gerichte rein**, eine Zeile pro Gericht (Anleitung steht in der Datei). Nach dem Commit auf `main` tauchen sie in der App auf.
- `gerichte.json` – Grundbestand. Häkchen hängen an der Position: Texte ändern ist ok, Zeilen einfügen, löschen oder umsortieren nicht.
- `index.html` – App, `sw.js` – Offline-Betrieb (Netz zuerst)

Häkchen, Merkliste, Tagebuch, Vorrat und eigene Gerichte liegen im Browser (localStorage). Umzug auf ein anderes Gerät: „Sicherung speichern“ / „Sicherung laden“.
