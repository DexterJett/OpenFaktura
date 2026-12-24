# OpenFaktura

OpenFaktura ist eine schlanke, lokale Desktop-Anwendung für Angebote, Aufträge und Rechnungen. Sie richtet sich an Einzelunternehmen, die ohne Cloud-Abo fakturieren möchten. Der erste Einsatzfall ist ein Liechtensteiner Einzelunternehmen für Reinigung, Aufträge und Produkte.

Die Oberfläche ist auf Deutsch. Firmendaten, MWST, Nummernkreise und optionale Module lassen sich in den Einstellungen anpassen.

**English summary:** OpenFaktura is a local-first, open-source desktop invoicing app (Electron, React, TypeScript, SQLite) for sole proprietorships. This repository currently contains the foundation: app shell, settings, customers, catalog, backups, and tests.

## Voraussetzungen

- Windows 10/11 (Entwicklung und Zielplattform)
- Node.js 22 oder neuer
- npm

## Lokal starten (Windows, PowerShell)

```powershell
git clone https://github.com/DexterJett/OpenFaktura.git
cd OpenFaktura
npm install
npm run dev
```

Die App öffnet ein Desktop-Fenster. Die Datenbank liegt im Benutzerprofil unter dem Electron-Pfad `userData` als `openfaktura.db`.

## Nützliche Befehle

```powershell
npm run typecheck
npm test
npm run build
npm run dist:win
```

`npm run dist:win` erzeugt einen NSIS-Installer im Ordner `release`.

## Was in diesem Stand funktioniert

- Übersicht mit Live-Zählern aus SQLite
- Kundenstamm mit Rechnungs- und Objektadresse
- Leistungs- und Produktkatalog
- Einstellungen für Firma, Bank, MWST, Nummernkreise, Module und Backup
- Platzhalter für die nächsten Fachmodule

## Datenbankwahl

Es wird **sql.js** verwendet. Damit entfallen native Rebuilds für `better-sqlite3` unter Windows und in GitHub Actions. Details stehen in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Lizenz

MIT
