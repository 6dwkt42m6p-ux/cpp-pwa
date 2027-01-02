# C++ Trainer (PWA) — Claude Instructions

React + TypeScript + Vite, installierbar, offline. Auslieferung: GitHub Pages unter `/cpp-pwa/` (`.github/workflows/deploy.yml`).
Allgemeine Regeln: `../CLAUDE.md`. Konzept und Plan liegen unter `docs/` im Projekt `../CppLearning` (privat).

## Das Repo ist öffentlich

- Keine Lerninhalte, Namen, Arbeitgeber oder Zielfirmen in Code, Tests, Beispieltexten oder Commits. Testdaten sind künstlich.
- Inhalte kommen zur Laufzeit aus einem privaten Repo; keine Zugangsschlüssel im Code oder Bundle.
- Vor dem Veröffentlichen: `python3 ../CppLearning/tools/check_public.py .`
- Git-Autor ist repo-lokal auf die noreply-Adresse gesetzt.

## Aufbau

- `src/lib/` Logik (`types.ts` Datenformen, `ansicht.ts` Darstellung); `src/ui/` zeigt nur an.
- `src/lib/` Daten: `progress.ts` (reine Funktionen am Lernstand), `progressStore.ts` (localStorage, Sicherungen, Import), `contentStore.ts`
  (Paket und Token), `useAppState.ts` (bündelt alles, einmal in `App.tsx`; Bereiche bekommen `app`). `pruefen.ts` prüft fremdes JSON.
- `src/lib/` Abgleich: `merge.ts` (je Eintrag), `gegenstelle.ts` (GitHub `progress.json`, Datei am Mac), `abgleich.ts` (Ablauf, Auslöser), `useAbgleich.ts`.
- `src/ui/shell/` Rahmen (`App.tsx`, Route, `ui.css`), `src/ui/bausteine/` Karte, Knopf, Segment, Icon, Detailfeld, Kennzahl, Anteil, Code, Markdown.
- `src/ui/{heute,lernen,interview,fortschritt,profil}/` je Bereich. Nur auf dem Gerät (localStorage): Uhr `lib/zeitlimit.ts`, Entwürfe `lib/faelle.ts`.
- **Mac-Betrieb:** dieselbe gebaute App aus `../CppLearning/local_server.py`, erkannt an `<meta name="cpp-lokal">` (`lib/lokal.ts`; ohne Meta `lokal === null`).
  Dann Inhalte ohne Token, Editor (CodeMirror) und Ausführen in Übung, Musterlösung und Beispiel, „Vorgemerkt“ in „Heute“. Alles Mac-Eigene mit Gewicht liegt in `ui/mac/`
  und wird nur über `ui/mac/lazy.ts` geladen: Das Stück `mac-*` steht nicht im Offline-Paket (`vite.config.ts`, `npm run bilder` prüft es).
  STAR-Notizen gehen nur zwischen `ui/mac/Star.tsx` und `/api/star`, nie in localStorage, Prompt oder Lernstand.
- **„Claude fragen“:** `lib/prompts.ts` füllt Vorlagen aus dem Paket (`prompts`), `bausteine/ClaudeFragen.tsx` kopiert sie. Keine Vorlagentexte im Code; Musterantwort und Lösung nie in den Prompt.
- `muster.html` + `src/muster/`: Bausteine mit künstlichen Texten, nur Entwicklung, nicht im Build.
- Herkunft des Looks: `../marathon-pwa/src/ui` (Kopie, kein gemeinsames Paket).

## Regeln

- Farben nur über CSS-Variablen in `ui.css`, Dunkel und Hell, Kontrast mindestens 4,5:1 (Test). Tippflächen mindestens 44 px. Oberfläche deutsch.
- Datum als lokales `JJJJ-MM-TT`, `today` ist Parameter. Speicherschlüssel beginnen mit `cpp_` (alle PWAs teilen die Adresse).
- `index.html` setzt die Darstellung vor dem ersten Bild und spiegelt `lib/ansicht.ts` (Test).
- Pfade zu `public/` in `index.html` mit `%BASE_URL%`.
- Logik test-first.
- `lib/planner.ts` und `lib/learningPath.ts` folgen den Python-Modulen in `../CppLearning` (Referenz). Änderung dort zuerst, dann
  `python3 ../CppLearning/tools/gen_logic_fixtures.py --out src/lib/fixtures/logik.json`; die Datei nie von Hand ändern.
- Lernstand nur über `app.update(p => ...)` ändern, nie direkt in den localStorage; Unlesbares wird gesichert, nie überschrieben.
- Neues Feld im Lernstand: `types.ts`, `FORM` in `progress.ts` und `merge.ts` (kommutativ, assoziativ, idempotent); Zeitstempel über `stempel()`.
- Das Token steht nur im Authorization-Kopf: nie in URL, Log, Meldung oder Export. Neues Feld im Paket: `types.ts` und Prüfung in `contentStore.ts`.

## Befehle

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"
npm run dev                                   # http://localhost:5173, Bausteine: /muster.html
npm run lint && npm test && npm run build     # Gate
npm run bilder                                # headless WebKit + Chromium, 390 und 1440, Dunkel/Hell -> bilder/; prüft Layout und Basispfad
                                              # dazu mac-*.png (WebKit, 1440 und 1000) samt Editor-Tastatur gegen die Attrappe
npm run build && node tools/lokal_attrappe.mjs --web dist   # Mac-Betrieb ansehen (Port 8533; führt nichts aus, Merkwörter im Code)
CPP_PAKET=/pfad/content.json npm run bilder   # dasselbe mit echtem Inhaltspaket (nie ins Repo kopieren)
npm run offline                               # Neustart ohne Netz in Chromium; WebKit headless nicht prüfbar, dort am iPhone
npm run symbol                                # PNG-Symbole aus public/icons/icon.svg neu erzeugen
```

Browser kommen aus dem vorhandenen Playwright-Cache (`playwright-core` exakt gepinnt, Chromium-Rückfall in `tools/browser.mjs`).
