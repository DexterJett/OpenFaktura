# Rechnungsimport

OpenFaktura kann Rechnungs**entwürfe** aus Dateien anlegen. Externe Tools, Skripte oder ein Excel-Export legen dazu eine JSON- oder CSV-Datei in den Import-Ordner. Die App vergibt Rechnungsnummer, QR-Referenz, Zahlungsziel und Dokumentsprache selbst. Importierte Belege bleiben Entwürfe: nichts wird automatisch freigegeben oder versendet.

Das JSON-Schema liegt unter [invoice-import.schema.json](invoice-import.schema.json).

## Ordner

Beim Start legt OpenFaktura den Ordner an und beobachtet ihn, solange die App läuft:

| System | Pfad |
| --- | --- |
| Windows | `%APPDATA%\OpenFaktura\import` |
| macOS | `~/Library/Application Support/OpenFaktura/import` |

Unterordner:

- `erledigt` – erfolgreich verarbeitete Dateien, mit Zeitstempel im Namen
- `fehler` – fehlgeschlagene Dateien plus gleichnamige `.txt` mit der Fehlermeldung

Nur vollständig geschriebene `.json`- und `.csv`-Dateien werden gelesen. Temporäre Endungen wie `.tmp` werden ignoriert. Der Import lässt sich unter **Einstellungen → Import** abschalten.

## JSON

Hauptformat. Eine Datei kann eine oder mehrere Rechnungen enthalten.

```json
{
  "version": 1,
  "invoices": [
    {
      "externalId": "reinigung-2026-12-mueller",
      "customer": { "number": "K-0003" },
      "date": "2026-12-15",
      "serviceDate": "Dezember 2026",
      "dueDays": 30,
      "language": "de",
      "title": "Unterhaltsreinigung Dezember",
      "introText": "Vielen Dank für Ihren Auftrag.",
      "footerText": "Zahlbar innert 30 Tagen.",
      "items": [
        {
          "catalogSku": "REIN-STD",
          "quantity": "36:30"
        },
        {
          "description": "Verbrauchsmaterial",
          "quantity": 1,
          "unit": "Pauschale",
          "unitPrice": 25,
          "vatRate": 8.1
        }
      ]
    }
  ]
}
```

### Felder

| Feld | Pflicht | Bedeutung |
| --- | --- | --- |
| `version` | nein | Aktuell `1` |
| `invoices` | ja | Liste der Rechnungen |
| `externalId` | nein | Idempotenzschlüssel. Existiert bereits eine Rechnung mit derselben ID, wird keine zweite angelegt. |
| `customer.number` | eines von beiden | Kundennummer, z. B. `K-0003` |
| `customer.name` | eines von beiden | Exakter Kundenname, Gross/Klein egal |
| `date` | nein | `YYYY-MM-DD`, Standard: heute |
| `serviceDate` | nein | Freitext-Leistungszeitraum, landet in den Notizen |
| `dueDays` | nein | Zahlungsziel in Tagen, sonst Wert aus den Einstellungen |
| `language` | nein | `de`, `en`, `fr`, `it`, `pl`, `pt`. Sonst Kundensprache bzw. Standard-Dokumentsprache |
| `title`, `introText`, `footerText` | nein | Freitext, landet in den Notizen |
| `items` | ja | Mindestens eine Position |
| `items[].catalogSku` | oder Beschreibung | Katalog-SKU. Beschreibung, Einheit, Preis und MWST kommen aus dem Katalog und lassen sich einzeln überschreiben |
| `items[].description` | oder SKU | Freitextposition |
| `items[].quantity` | ja | Zahl oder bei Stunden `h:mm`, z. B. `36:30` |
| `items[].unit` | nein | z. B. `Std.` |
| `items[].unitPrice` | bei freien Positionen | Einzelpreis |
| `items[].vatRate` | nein | MWST-Satz, sonst Katalog bzw. Standardsatz |

Kunden werden **nicht** automatisch angelegt. Fehlt der Kunde oder ist der Name mehrdeutig, schlägt der Import fehl.

## CSV

Für Excel: eine Zeile pro Position. Semikolon oder Komma, UTF-8 mit oder ohne BOM.

```csv
Rechnung;Kundennummer oder Kunde;Datum;Leistungszeitraum;Artikel-Nr oder Beschreibung;Menge;Einheit;Preis
R-100;K-0003;2026-12-15;Dezember 2026;REIN-STD;36:30;Std.;
R-100;K-0003;2026-12-15;Dezember 2026;Verbrauchsmaterial;1;Pauschale;25,00
```

Die Spalte `Rechnung` gruppiert Positionen zu einem Entwurf. `Kundennummer oder Kunde` darf eine Kundennummer oder den exakten Namen enthalten. `Artikel-Nr oder Beschreibung` wird zuerst als SKU gesucht; gibt es keinen Katalogtreffer, gilt der Wert als Beschreibung und braucht dann einen Preis.

## Ablauf in der App

1. Datei in den Import-Ordner legen.
2. OpenFaktura liest die Datei, prüft Kunde und Positionen und legt Entwürfe an.
3. Unter **Rechnungen** prüfen und erst danach freigeben.

Unter **Einstellungen → Import** gibt es den Schalter, den Knopf zum Öffnen des Ordners, Beispieldateien und die letzten zehn Importe.
