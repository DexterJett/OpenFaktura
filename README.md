# OpenFaktura

OpenFaktura ist eine schlanke, lokale Desktop-Anwendung für Angebote, Aufträge und Rechnungen. Sie richtet sich an Einzelunternehmen, die ohne Cloud-Abo fakturieren möchten. Der erste Einsatzfall ist ein Liechtensteiner Einzelunternehmen für Reinigung, Aufträge und Produkte.

Die Oberfläche und die Belege sind mehrsprachig: Deutsch, Englisch, Französisch, Italienisch, Polnisch und Portugiesisch. Firmendaten, MWST, Nummernkreise und optionale Module lassen sich in den Einstellungen anpassen. Für die PDF-Ausgabe sind die freien DejaVu-Schriften beigelegt, damit auch polnische und portugiesische Zeichen korrekt erscheinen.

**English summary:** OpenFaktura is a local-first, open-source desktop invoicing app (Electron, React, TypeScript, SQLite) for sole proprietorships. The MVP now covers quotes, orders, invoices, recurring invoices, dunning, PDF/QR bills, time tracking, work reports, expenses, and a simple revenue overview. The interface and documents are available in German, English, French, Italian, Polish, and Portuguese.

## Herunterladen

Klicke auf den Knopf für deinen Computer. Der Download startet sofort. Du brauchst nur diese eine Datei.

<p>
  <a href="https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Setup.exe">
    <img alt="Für Windows herunterladen" src="https://img.shields.io/badge/F%C3%BCr_Windows_herunterladen-0B6A3C?style=for-the-badge&amp;logo=windows&amp;logoColor=white">
  </a>
  <a href="https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Apple-Chip.dmg">
    <img alt="Für Mac mit Apple-Chip (M1 und neuer)" src="https://img.shields.io/badge/F%C3%BCr_Mac_mit_Apple--Chip_(M1_und_neuer)-0B6A3C?style=for-the-badge&amp;logo=apple&amp;logoColor=white">
  </a>
  <a href="https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Intel.dmg">
    <img alt="Für Mac mit Intel-Prozessor" src="https://img.shields.io/badge/F%C3%BCr_Mac_mit_Intel--Prozessor-0B6A3C?style=for-the-badge&amp;logo=apple&amp;logoColor=white">
  </a>
</p>

- [Für Windows herunterladen](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Setup.exe)
- [Für Mac mit Apple-Chip (M1 und neuer)](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Apple-Chip.dmg)
- [Für Mac mit Intel-Prozessor](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Intel.dmg)

**English:** [Download for Windows](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Setup.exe) · [Download for Mac with Apple chip (M1 and newer)](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Apple-Chip.dmg) · [Download for Mac with Intel processor](https://github.com/DexterJett/OpenFaktura/releases/latest/download/OpenFaktura-Mac-Intel.dmg)

### Welchen Mac habe ich?

1. Oben links auf das Apfel-Menü klicken.
2. Auf **Über diesen Mac** klicken.
3. Steht dort **Chip** und danach zum Beispiel Apple M1, M2, M3 oder M4, nimm **Für Mac mit Apple-Chip**.
4. Steht dort **Prozessor** und danach Intel, nimm **Für Mac mit Intel-Prozessor**.

### Windows installieren

1. Die heruntergeladene Datei **OpenFaktura-Setup.exe** öffnen (Doppelklick).
2. Falls Windows **„Der Computer wurde durch Windows geschützt“** zeigt: auf **Weitere Informationen** klicken, danach auf **Trotzdem ausführen**.
3. Den Schritten auf dem Bildschirm folgen.
4. OpenFaktura über das Symbol auf dem Desktop oder im Startmenü öffnen.

### Mac installieren

1. Die heruntergeladene Datei öffnen (Doppelklick).
2. **OpenFaktura** in den Ordner **Programme** ziehen.
3. OpenFaktura aus dem Ordner **Programme** öffnen.
4. Falls der Mac die App beim ersten Start blockiert: **Systemeinstellungen → Datenschutz & Sicherheit** öffnen und bei OpenFaktura auf **Trotzdem öffnen** klicken. Danach OpenFaktura noch einmal öffnen.

### Updates

Nach der Installation musst du Updates nicht selbst suchen. OpenFaktura bietet neue Versionen in der App an. Du entscheidest, ob du aktualisieren möchtest. Unter Windows läuft das Update danach ohne Installationsassistenten: Speichere ungespeicherte Eingaben, klicke auf **Neu starten & aktualisieren**, und OpenFaktura startet nach der Aktualisierung von selbst wieder. Firmendaten und Belege bleiben erhalten. Auf einem unsignierten Mac öffnet die App weiterhin die Release-Seite.

**English installation, in short:** Windows: open `OpenFaktura-Setup.exe`. If Windows protects the PC, click **More info**, then **Run anyway**. Mac: open the downloaded file, drag OpenFaktura into **Applications**, then open it. If macOS blocks the first start, go to **System Settings → Privacy & Security** and click **Open Anyway**. After that, updates are offered inside the app.

Die anderen Dateien auf der Release-Seite brauchst du zum Installieren nicht. Sie sind für automatische Updates.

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

Die App öffnet ein Desktop-Fenster. Die Datenbank liegt im Benutzerprofil unter dem Electron-Pfad `userData` als `openfaktura.db`. Belege zu Ausgaben liegen im Unterordner `receipts`. Rechnungsentwürfe aus JSON- oder CSV-Dateien können über den Unterordner `import` angelegt werden; Details stehen in [docs/IMPORT.md](docs/IMPORT.md).

## Nützliche Befehle

```powershell
npm run typecheck
npm test
npm run build
npm run dist:win
npm run dist:mac
```

`npm run dist:win` erzeugt den Windows-Installer `OpenFaktura-Setup.exe` im Ordner `release`. `npm run dist:mac` erzeugt unter macOS `OpenFaktura-Mac-Apple-Chip.dmg`, `OpenFaktura-Mac-Intel.dmg` sowie die ZIP-Dateien für Updates. Ohne die Signatur-Secrets baut `dist:mac` unsigniert.

## Release erzeugen

1. Die Versionsnummer in `package.json` bei Bedarf anheben.
2. Einen Tag `vX.Y.Z` setzen und pushen, zum Beispiel `v0.1.0`. Die CI übernimmt die Tag-Version in die App. Die Download-Dateinamen bleiben gleich: `OpenFaktura-Setup.exe`, `OpenFaktura-Mac-Apple-Chip.dmg` und `OpenFaktura-Mac-Intel.dmg`.
3. Der Release-Workflow baut Windows und macOS parallel. Ein gemeinsamer Publish-Schritt lädt danach alle Dateien in dasselbe GitHub Release: Windows-Installer, `.blockmap` und `latest.yml` sowie Mac-DMG, Mac-ZIP, deren Blockmaps und `latest-mac.yml`. Die ZIP-Namen behalten `arm64` bzw. `x64`, damit der Mac-Updater die passende Architektur findet. Die Release-Notes beginnen mit dem Block **Welche Datei brauche ich?**, danach folgt der CHANGELOG-Abschnitt.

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
- Einstellungen für Firma, Bank, MWST, Nummernkreise, Mahnstufen, Module, Sprache, Import und Backup
- Import-Ordner für Rechnungsentwürfe aus JSON oder CSV, ohne automatischen Versand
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
