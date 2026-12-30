# OpenFaktura

OpenFaktura ist eine schlanke, lokale Desktop-Anwendung für Angebote, Aufträge und Rechnungen. Sie richtet sich an Einzelunternehmen, die ohne Cloud-Abo fakturieren möchten. Der erste Einsatzfall ist ein Liechtensteiner Einzelunternehmen für Reinigung, Aufträge und Produkte.

Die Oberfläche ist auf Deutsch. Firmendaten, MWST, Nummernkreise und optionale Module lassen sich in den Einstellungen anpassen.

**English summary:** OpenFaktura is a local-first, open-source desktop invoicing app (Electron, React, TypeScript, SQLite) for sole proprietorships. The MVP now covers quotes, orders, invoices, recurring invoices, dunning, PDF/QR bills, time tracking, work reports, expenses, and a simple revenue overview.

## Download & Installation

Die fertige Windows-Version steht auf der GitHub-Releases-Seite:
[https://github.com/DexterJett/OpenFaktura/releases/latest](https://github.com/DexterJett/OpenFaktura/releases/latest)

1. Die Datei `OpenFaktura-Setup-x.y.z.exe` herunterladen.
2. Die Setup-Datei doppelklicken und dem Installationsassistenten folgen. Desktop- und Startmenü-Verknüpfungen werden angelegt; das Installationsverzeichnis lässt sich wählen.
3. OpenFaktura über das Desktop- oder Startmenü-Symbol starten.

Der Installer ist noch nicht code-signiert. Windows SmartScreen kann deshalb **„Der Computer wurde durch Windows geschützt“** anzeigen. In diesem Fall auf **„Weitere Informationen“** und danach auf **„Trotzdem ausführen“** klicken.

Die Fachdaten liegen lokal im Windows-Benutzerprofil unter `%APPDATA%\OpenFaktura\`: die Datenbank `openfaktura.db` und der Ordner `receipts` für Ausgabenbelege. Eine Deinstallation löscht diese Daten nicht.

Nur die Erstinstallation läuft über die Setup-Datei. Spätere Updates kommen direkt in der App: OpenFaktura sucht beim Start im Hintergrund nach einer neueren Version und zeigt dann den Hinweis **„Version X.Y.Z verfügbar“**. Mit **„Jetzt aktualisieren“** wird das Update geladen, mit **„Neu starten & installieren“** übernommen. Unter **Einstellungen → Über / Updates** lässt sich die Prüfung auch manuell starten. Ohne Zustimmung wird nichts installiert.

## Voraussetzungen für die Entwicklung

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

## Release erzeugen

1. Die Versionsnummer in `package.json` bei Bedarf anheben.
2. Einen Tag `vX.Y.Z` setzen und pushen, zum Beispiel `v0.1.0`. Die CI übernimmt die Tag-Version in den Installer-Namen `OpenFaktura-Setup-X.Y.Z.exe`.
3. Der Release-Workflow baut den Windows-Installer und lädt `OpenFaktura-Setup-X.Y.Z.exe`, die zugehörige `.blockmap` und `latest.yml` in das GitHub Release. Diese Dateien braucht die App für In-App-Updates.

Ein manueller Lauf über **Actions → Release → Run workflow** ohne Tag legt den Installer nur als Workflow-Artefakt ab.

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
- Windows-Installer über GitHub Releases und In-App-Updates nach der Erstinstallation

## Datenbankwahl

Es wird **sql.js** verwendet. Damit entfallen native Rebuilds für `better-sqlite3` unter Windows und in GitHub Actions. Details stehen in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Lizenz

MIT
