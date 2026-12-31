# OpenFaktura

OpenFaktura ist eine schlanke, lokale Desktop-Anwendung für Angebote, Aufträge und Rechnungen. Sie richtet sich an Einzelunternehmen, die ohne Cloud-Abo fakturieren möchten. Der erste Einsatzfall ist ein Liechtensteiner Einzelunternehmen für Reinigung, Aufträge und Produkte.

Die Oberfläche und die Belege sind mehrsprachig: Deutsch, Englisch, Französisch, Italienisch, Polnisch und Portugiesisch. Firmendaten, MWST, Nummernkreise und optionale Module lassen sich in den Einstellungen anpassen. Für die PDF-Ausgabe sind die freien DejaVu-Schriften beigelegt, damit auch polnische und portugiesische Zeichen korrekt erscheinen.

**English summary:** OpenFaktura is a local-first, open-source desktop invoicing app (Electron, React, TypeScript, SQLite) for sole proprietorships. The MVP now covers quotes, orders, invoices, recurring invoices, dunning, PDF/QR bills, time tracking, work reports, expenses, and a simple revenue overview. The interface and documents are available in German, English, French, Italian, Polish, and Portuguese.

## Download & Installation

Die fertigen Installationsdateien stehen auf der GitHub-Releases-Seite:
[https://github.com/DexterJett/OpenFaktura/releases/latest](https://github.com/DexterJett/OpenFaktura/releases/latest)

### Windows

1. Die Datei `OpenFaktura-Setup-x.y.z.exe` herunterladen.
2. Die Setup-Datei doppelklicken und dem Installationsassistenten folgen. Desktop- und Startmenü-Verknüpfungen werden angelegt; das Installationsverzeichnis lässt sich wählen.
3. OpenFaktura über das Desktop- oder Startmenü-Symbol starten.

Der Installer ist noch nicht code-signiert. Windows SmartScreen kann deshalb **„Der Computer wurde durch Windows geschützt“** anzeigen. In diesem Fall auf **„Weitere Informationen“** und danach auf **„Trotzdem ausführen“** klicken.

Die Fachdaten liegen lokal im Windows-Benutzerprofil unter `%APPDATA%\OpenFaktura\`: die Datenbank `openfaktura.db` und der Ordner `receipts` für Ausgabenbelege. Eine Deinstallation löscht diese Daten nicht.

### macOS

1. Die passende DMG-Datei herunterladen:
   - Apple Silicon (M1, M2, M3, M4 und neuer): `OpenFaktura-x.y.z-arm64.dmg`
   - Intel-Mac: `OpenFaktura-x.y.z-x64.dmg`
2. Die DMG öffnen und `OpenFaktura.app` in den Ordner **Programme** ziehen.
3. OpenFaktura aus dem Programme-Ordner oder über Spotlight starten.

Die ZIP-Dateien `OpenFaktura-x.y.z-arm64.zip` und `OpenFaktura-x.y.z-x64.zip` sowie `latest-mac.yml` braucht die App für Updates. Zum Installieren reicht die DMG.

Solange die Mac-App nicht mit einem Apple-Developer-ID-Zertifikat signiert und notarisiert ist, blockiert macOS den ersten Start. Dann die App im Finder mit Rechtsklick → **Öffnen** starten und den Hinweis bestätigen. Alternativ nach dem ersten Startversuch **Systemeinstellungen → Datenschutz & Sicherheit** öffnen und bei OpenFaktura auf **Trotzdem öffnen** klicken.

Die Fachdaten liegen unter `~/Library/Application Support/OpenFaktura/`: die Datenbank `openfaktura.db` und der Ordner `receipts` für Ausgabenbelege.

### Updates in der App

Nur die Erstinstallation läuft über Setup-Datei bzw. DMG. Spätere Updates kommen direkt in der App: OpenFaktura sucht beim Start im Hintergrund nach einer neueren Version und zeigt dann den Hinweis **„Version X.Y.Z verfügbar“**. Unter Windows wird das Update mit **„Jetzt aktualisieren“** geladen und mit **„Neu starten & installieren“** übernommen. Auf einem signierten Mac gilt derselbe Ablauf. Ist die Mac-App unsigniert, öffnet **„Download-Seite öffnen“** die Release-Seite, weil macOS automatische Updates nur bei signierten Apps zulässt. Unter **Einstellungen → Über / Updates** lässt sich die Prüfung auch manuell starten. Ohne Zustimmung wird nichts installiert.

## Voraussetzungen für die Entwicklung

- Windows 10/11 oder macOS
- Node.js 22 oder neuer
- npm

## Lokal starten (Windows, PowerShell)

```powershell
git clone https://github.com/DexterJett/OpenFaktura.git
cd OpenFaktura
npm install
npm run dev
```

Dieselben Befehle funktionieren unter macOS in der Terminal-App (`git clone`, `cd OpenFaktura`, `npm install`, `npm run dev`).

Die App öffnet ein Desktop-Fenster. Die Datenbank liegt im Benutzerprofil unter dem Electron-Pfad `userData` als `openfaktura.db`. Belege zu Ausgaben liegen im Unterordner `receipts`.

## Nützliche Befehle

```powershell
npm run typecheck
npm test
npm run build
npm run dist:win
npm run dist:mac
```

`npm run dist:win` erzeugt einen NSIS-Installer im Ordner `release`. `npm run dist:mac` erzeugt unter macOS die DMG- und ZIP-Dateien für Apple Silicon und Intel. Ohne die Signatur-Secrets baut `dist:mac` unsigniert.

## Release erzeugen

1. Die Versionsnummer in `package.json` bei Bedarf anheben.
2. Einen Tag `vX.Y.Z` setzen und pushen, zum Beispiel `v0.1.0`. Die CI übernimmt die Tag-Version in die Dateinamen `OpenFaktura-Setup-X.Y.Z.exe` sowie `OpenFaktura-X.Y.Z-arm64.dmg` und `OpenFaktura-X.Y.Z-x64.dmg`.
3. Der Release-Workflow baut Windows und macOS parallel. Ein gemeinsamer Publish-Schritt lädt danach alle Dateien in dasselbe GitHub Release: Windows-Installer, `.blockmap` und `latest.yml` sowie Mac-DMG, Mac-ZIP, deren Blockmaps und `latest-mac.yml`. Diese Dateien braucht die App für In-App-Updates.

Ein manueller Lauf über **Actions → Release → Run workflow** ohne Tag legt die Windows- und Mac-Dateien nur als Workflow-Artefakt ab. Pull Requests gegen `main` bauen dieselben Artefakte ebenfalls, ohne ein Release zu erzeugen.

Für signierte und notarisierte Mac-Builds müssen im Repository diese Secrets hinterlegt sein: `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` und `APPLE_TEAM_ID`. Fehlt eines davon, baut der Workflow die Mac-App unsigniert weiter.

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
- Einstellungen für Firma, Bank, MWST, Nummernkreise, Mahnstufen, Module, Sprache und Backup
- App-Sprache und Dokumentsprache, inklusive Kunden- und Belegüberschreibung
- Helle und dunkle Darstellung, Status-Badges, Toasts sowie optionale Effekte und Animationen
- Einklappbare Adresse in den Belegeditoren, damit Leistungen, Stunden und Totale ohne Scrollen sichtbar bleiben
- Windows-Installer und macOS-DMG über GitHub Releases sowie In-App-Updates nach der Erstinstallation

## Sprachen

Unter **Einstellungen → Sprache** wählen Sie die App-Sprache. Standard ist die Systemsprache, falls sie unterstützt wird, sonst Deutsch. Die Umschaltung gilt sofort und ohne Neustart.

Die Standard-Dokumentsprache steuert Rechnungen, Offerten, Mahnungen, Gutschriften, Arbeitsrapporte und Lieferscheine. Pro Kunde und pro Beleg lässt sie sich überschreiben. Der QR-Zahlteil folgt dem Swiss-Standard und unterstützt DE, EN, FR und IT. Für Polnisch und Portugiesisch bleibt der übrige Beleg in der gewählten Sprache, der Zahlteil erscheint auf Englisch.

### Eine weitere Sprache beitragen

1. Kopieren Sie `src/shared/i18n/messages/de.ts` nach `src/shared/i18n/messages/<code>.ts`.
2. Übersetzen Sie alle Werte. Die Schlüssel müssen unverändert bleiben.
3. Ergänzen Sie den Sprachcode in `APP_LOCALES` in `src/shared/i18n/locales.ts` und registrieren Sie die Datei in `src/shared/i18n/translate.ts`.
4. Führen Sie `npm test` aus. Der Test `i18n catalogs` schlägt fehl, wenn Schlüssel fehlen oder überzählig sind.
5. Öffnen Sie einen Pull Request. Fachbegriffe wie Offerte, Mahnung und MWST sollten in der Zielsprache üblich und im Schweizer bzw. Liechtensteiner Kontext verständlich sein.

## Datenbankwahl

Es wird **sql.js** verwendet. Damit entfallen native Rebuilds für `better-sqlite3` unter Windows und in GitHub Actions. Details stehen in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Lizenz

MIT
