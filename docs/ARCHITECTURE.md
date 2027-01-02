# OpenFaktura Architektur

OpenFaktura ist eine lokale Desktop-Anwendung. Alle Fachdaten liegen in einer SQLite-Datei im Benutzerverzeichnis. Es gibt keinen Cloud-Zwang und keinen eingebauten Login.

## Schichten

```
Renderer (React, mehrsprachig)
    │  window.openfaktura  (typed IPC)
Preload (contextBridge, contextIsolation)
    │
Main (Electron)
    ├── IPC-Handler
    ├── Backup Export / Restore
    ├── PDF, CSV und Belegablage
    ├── Import-Ordner für Rechnungsentwürfe
    └── SQLite (sql.js) + versionierte Migrationen
```

- **Main**: Fenster, Dateidialoge, Datenbank, Backup, PDF, CSV, Belege.
- **Preload**: schmale, typisierte API. `nodeIntegration` ist aus, `contextIsolation` ist an.
- **Renderer**: Oberfläche, Formulare, Navigation.
- **Shared**: Typen, Standardwerte, Nummernkreise, MWST-, Perioden- und Rundungshelfer.

## Datenbank

Gewählt wurde **sql.js** (SQLite als WebAssembly). Native Module wie `better-sqlite3` brauchen unter Windows und in CI einen Rebuild gegen die Electron-ABI. sql.js läuft ohne Compiler, ohne `electron-rebuild` und lässt sich mit `electron-builder` paketieren. Die WASM-Datei wird aus dem ASAR ausgepackt.

Die Datei liegt unter `app.getPath('userData')/openfaktura.db`. Unter Windows ist das `%APPDATA%\OpenFaktura\`, unter macOS `~/Library/Application Support/OpenFaktura/`. Nach Schreibzugriffen wird der Speicherstand auf die Platte geschrieben. Ausgabenbelege liegen zusätzlich unter `userData/receipts` und als Base64 in der Datenbank, damit der JSON-Backup vollständig bleibt. Im Windows- und macOS-Paket liegt die sql.js-WASM-Datei zusätzlich unter `resources/sqljs` bzw. `Contents/Resources/sqljs`, damit die installierte App die Datenbank öffnen kann.

### Tabellen in diesem Stand

- `schema_migrations`
- `settings` (eine Zeile mit JSON-Payload)
- `customers` inkl. separater Einsatz-/Objektadresse und optionaler Dokumentsprache
- `catalog_items`
- `orders` und `order_items`
- `invoices` und `invoice_items` (inkl. optionaler `external_id` für den Datei-Import)
- `quotes` und `quote_items`
- `recurring_templates` und `recurring_template_items`
- `dunning_notices`
- `time_entries`
- `work_reports` und `work_report_items`
- `expenses`

PDF-Dateien entstehen im Main-Prozess mit `pdfkit`. Ist das Modul `qr_bill` aktiv, hängt `swissqrbill` den SIX-Zahlteil an Rechnungen und Mahnungen an. Arbeitsrapporte und Lieferscheine nutzen dasselbe A4-Layout ohne Zahlteil, dafür mit Unterschriftszeilen.

## Module

Die Einstellungen schalten optionale Module frei. Die Seitenleiste und die Übersichtskarten blenden deaktivierte Bereiche aus. Alle MVP-Module sind als echte Fachseiten umgesetzt.

| Stand | Inhalt |
| --- | --- |
| Foundation | Scaffolding, Einstellungen, Kunden, Katalog, Backup |
| MVP Belege | Aufträge, Rechnungen, Teilrechnungen, Gutschriften, PDF, QR-Rechnung |
| MVP Folgebelege | Angebote, wiederkehrende Rechnungen, Mahnwesen |
| MVP Einsatz und Finanzen | Zeiterfassung, Arbeitsrapporte, Ausgaben, Einnahmen-Übersicht |
| UI & UX Politur | Icons, Status-Badges, Hell/Dunkel, Toasts, Übergänge und optionale Feier-Effekte |
| Einklappbare Adresse (dieser Stand) | Kompakte Adresszeile in Rechnungen, Angeboten, Aufträgen, Vorlagen und Rapporten |

## Backup

Der Export schreibt ein JSON mit Metadaten und allen Tabellen. Die Wiederherstellung ersetzt den lokalen Bestand und wendet danach fehlende Migrationen an. Ältere Backups ohne die neuen Tabellen bleiben lesbar.

## Build

- Entwicklung: `electron-vite`
- Produktion: `electron-vite build`
- Windows-Installer: `electron-builder` mit NSIS
- macOS: `electron-builder` mit DMG und ZIP für `arm64` und `x64`
- CI: Typecheck, Vitest, Production Build
- Release: Tag `v*` baut Windows und macOS parallel; ein Publish-Job lädt NSIS, `latest.yml`, `.blockmap`, DMG, ZIP, Mac-Blockmaps und `latest-mac.yml` in dasselbe GitHub Release. Die Installer heissen dauerhaft `OpenFaktura-Setup.exe`, `OpenFaktura-Mac-Apple-Chip.dmg` und `OpenFaktura-Mac-Intel.dmg`, damit `releases/latest/download/<Name>` ohne Versionsnummer funktioniert. `latest.yml` und `latest-mac.yml` zeigen auf diese Dateinamen. Mac-ZIP-Dateien behalten `arm64` bzw. `x64` im Namen, weil electron-updater die Architektur daraus liest.
- Updates: `electron-updater` prüft öffentliche GitHub Releases; Download und Aktualisierung starten nur nach Bestätigung in der App. Unter Windows ruft die App `quitAndInstall(true, true)` auf, damit der NSIS-Installer mit `/S --updated --force-run` still aktualisiert und die App danach neu startet. `oneClick` bleibt `false` für die Erstinstallation; `perMachine: false` hält die Installation im Benutzerverzeichnis. Unsignierte Mac-Builds öffnen stattdessen die Release-Seite, weil Auto-Update unter macOS eine Signatur braucht. Die Version steht weiter in `latest.yml` / `latest-mac.yml`. Beim Wechsel von versionierten Namen (0.2.0) auf stabile Namen lädt der Updater die neue Datei anhand der neuen Metadaten; fehlt die alte Blockmap unter dem neuen Namen, fällt er auf einen vollständigen Download zurück.
