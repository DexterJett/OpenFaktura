# OpenFaktura

OpenFaktura ist eine schlanke, lokale Desktop-Anwendung für Angebote, Aufträge und Rechnungen. Sie richtet sich an Einzelunternehmen, die ohne Cloud-Abo fakturieren möchten. Der erste Einsatzfall ist ein Liechtensteiner Einzelunternehmen für Reinigung, Aufträge und Produkte.

Die Oberfläche ist auf Deutsch. Firmendaten, MWST, Nummernkreise und optionale Module lassen sich in den Einstellungen anpassen.

**English summary:** OpenFaktura is a local-first, open-source desktop invoicing app (Electron, React, TypeScript, SQLite) for sole proprietorships. The MVP now covers quotes, orders, invoices, recurring invoices, dunning, PDF/QR bills, time tracking, work reports, expenses, and a simple revenue overview.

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

Die App öffnet ein Desktop-Fenster. Die Datenbank liegt im Benutzerprofil unter dem Electron-Pfad `userData` als `openfaktura.db`. Belege zu Ausgaben liegen im Unterordner `receipts`.

## Nützliche Befehle

```powershell
npm run typecheck
npm test
npm run build
npm run dist:win
```

`npm run dist:win` erzeugt einen NSIS-Installer im Ordner `release`.

## Was in diesem Stand funktioniert

- Übersicht mit Live-Zählern für Kunden, Angebote, Aufträge, offene und überfällige Rechnungen, fällige Vorlagen, Mahnbedarf, offene Stunden, Rapporte und Ausgaben
- Kundenstamm mit Rechnungs- und Objektadresse
- Leistungs- und Produktkatalog
- Angebote / Offerten mit PDF-Export und 1-Klick-Umwandlung in Auftrag oder Rechnung
- Aufträge mit 1-Klick-Umwandlung in eine Rechnung und optionaler Teilrechnung
- Rechnungen, Teilrechnungen und Gutschriften inkl. Statusführung
- Wiederkehrende Rechnungen für laufende Verträge inkl. Sammelabrechnung fälliger Vorlagen
- Mahnwesen mit Zahlungserinnerung, 1. und 2. Mahnung sowie PDF, optional mit QR-Zahlteil
- PDF-Export, optional mit Swiss/Liechtenstein QR-Zahlteil
- Stundenpositionen als Stunden und Minuten (60er-Basis) statt Dezimalstunden
- Zeiterfassung auf Kunden und Aufträge mit 1-Klick-Übernahme in eine Rechnung
- Arbeitsrapporte und Lieferscheine mit PDF und Unterschriftszeilen
- Ausgaben und Belege mit Suche, Filtern, Beleganhang und CSV-Export
- Einfache Einnahmen-Übersicht mit Zeitraum, Kennzahlen, Monatsbalken, MWST-Saldo und CSV-Export
- Einstellungen für Firma, Bank, MWST, Nummernkreise, Mahnstufen, Module und Backup
- Helle und dunkle Darstellung, Status-Badges, Toasts sowie optionale Effekte und Animationen
- Einklappbare Adresse in den Belegeditoren, damit Leistungen, Stunden und Totale ohne Scrollen sichtbar bleiben

## Datenbankwahl

Es wird **sql.js** verwendet. Damit entfallen native Rebuilds für `better-sqlite3` unter Windows und in GitHub Actions. Details stehen in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Lizenz

MIT
