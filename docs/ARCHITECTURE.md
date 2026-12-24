# OpenFaktura Architektur

OpenFaktura ist eine lokale Desktop-Anwendung. Alle Fachdaten liegen in einer SQLite-Datei im Benutzerverzeichnis. Es gibt keinen Cloud-Zwang und keinen eingebauten Login.

## Schichten

```
Renderer (React, Deutsch)
    │  window.openfaktura  (typed IPC)
Preload (contextBridge, contextIsolation)
    │
Main (Electron)
    ├── IPC-Handler
    ├── Backup Export / Restore
    └── SQLite (sql.js) + versionierte Migrationen
```

- **Main**: Fenster, Dateidialoge, Datenbank, Backup.
- **Preload**: schmale, typisierte API. `nodeIntegration` ist aus, `contextIsolation` ist an.
- **Renderer**: Oberfläche, Formulare, Navigation.
- **Shared**: Typen, Standardwerte, Nummernkreise, MWST- und Rundungshelfer.

## Datenbank

Gewählt wurde **sql.js** (SQLite als WebAssembly). Native Module wie `better-sqlite3` brauchen unter Windows und in CI einen Rebuild gegen die Electron-ABI. sql.js läuft ohne Compiler, ohne `electron-rebuild` und lässt sich mit `electron-builder` paketieren. Die WASM-Datei wird aus dem ASAR ausgepackt.

Die Datei liegt unter `app.getPath('userData')/openfaktura.db`. Nach Schreibzugriffen wird der Speicherstand auf die Platte geschrieben.

### Tabellen in diesem Stand

- `schema_migrations`
- `settings` (eine Zeile mit JSON-Payload)
- `customers` inkl. separater Einsatz-/Objektadresse
- `catalog_items`
- `orders` und `order_items`
- `invoices` und `invoice_items`

PDF-Dateien entstehen im Main-Prozess mit `pdfkit`. Ist das Modul `qr_bill` aktiv, hängt `swissqrbill` den SIX-Zahlteil an.

## Module und Roadmap

Die Einstellungen schalten optionale Module frei. Die Seitenleiste blendet deaktivierte Bereiche aus.

| Stand | Inhalt |
| --- | --- |
| Foundation | Scaffolding, Einstellungen, Kunden, Katalog, Backup |
| MVP Belege (dieser Stand) | Aufträge, Rechnungen, Teilrechnungen, Gutschriften, PDF, QR-Rechnung |
| MVP Finanzen | Zahlungen, einfache Einnahmen |
| MVP Einsatz | Zeiterfassung, Arbeitsrapporte, Ausgaben |
| Ausbau | Wiederkehrende Rechnungen, Mahnwesen, Teilrechnungen/Gutschriften |

## Backup

Der Export schreibt ein JSON mit Metadaten und allen Tabellen. Die Wiederherstellung ersetzt den lokalen Bestand und wendet danach fehlende Migrationen an.

## Build

- Entwicklung: `electron-vite`
- Produktion: `electron-vite build`
- Windows-Installer: `electron-builder` mit NSIS
- CI: Typecheck, Vitest, Production Build
