import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_DUNNING_SETTINGS } from '@shared/defaults'
import { previewNumberRange } from '@shared/domain/numberRange'
import {
  FEATURE_LABELS,
  NUMBER_RANGE_LABELS,
  type AppSettings,
  type CurrencyCode,
  type FeatureToggles,
  type NumberRangeKey,
  type VatMode,
  type VatRate
} from '@shared/types'
import { DatabaseBackup, Save } from 'lucide-react'
import { AboutUpdatesCard } from '../components/AboutUpdatesCard'
import { Banner, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { useEffectsPreference } from '../hooks/useEffectsPreference'
import { useToast } from '../components/ToastProvider'
import { useTheme } from '../theme/ThemeProvider'

const TABS = [
  { id: 'company', label: 'Firmendaten & Logo' },
  { id: 'bank', label: 'Bank & Währung' },
  { id: 'vat', label: 'MWST' },
  { id: 'numbers', label: 'Nummernkreise' },
  { id: 'modules', label: 'Module' },
  { id: 'dunning', label: 'Mahnwesen' },
  { id: 'appearance', label: 'Darstellung' },
  { id: 'backup', label: 'Backup' },
  { id: 'about', label: 'Über / Updates' }
] as const

type TabId = (typeof TABS)[number]['id']

export function SettingsPage({
  settings,
  onSaved
}: {
  settings: AppSettings
  onSaved: (settings: AppSettings) => void
}) {
  const [tab, setTab] = useState<TabId>('company')
  const [draft, setDraft] = useState<AppSettings>(settings)
  const [error, setError] = useState('')
  const toast = useToast()
  const { theme, setTheme } = useTheme()
  const [effectsEnabled, setEffectsEnabled] = useEffectsPreference()

  const rangeKeys = useMemo(() => Object.keys(NUMBER_RANGE_LABELS) as NumberRangeKey[], [])

  useEffect(() => {
    void window.openfaktura.settings
      .get()
      .then((fresh) => {
        setDraft(fresh)
        onSaved(fresh)
      })
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [onSaved])

  function patch<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function save(): Promise<void> {
    setError('')
    try {
      const saved = await window.openfaktura.settings.update(draft)
      setDraft(saved)
      onSaved(saved)
      toast.success('Einstellungen wurden gespeichert.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function onLogoChange(file: File | undefined): Promise<void> {
    if (!file) {
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      patch('company', { ...draft.company, logoDataUrl: String(reader.result ?? '') })
    }
    reader.readAsDataURL(file)
  }

  async function exportBackup(): Promise<void> {
    setError('')
    try {
      const result = await window.openfaktura.backup.export()
      if (!result.canceled) {
        toast.success(`Backup gespeichert: ${result.filePath}`)
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function importBackup(): Promise<void> {
    if (!window.confirm('Der aktuelle Datenbestand wird durch das Backup ersetzt. Fortfahren?')) {
      return
    }
    setError('')
    try {
      const result = await window.openfaktura.backup.import()
      if (!result.canceled) {
        const refreshed = await window.openfaktura.settings.get()
        setDraft(refreshed)
        onSaved(refreshed)
        toast.success('Backup wurde wiederhergestellt.')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Einstellungen"
        subtitle="Firmendaten, Bankverbindung, MWST, Nummernkreise, Module, Darstellung, Sicherung und Updates."
        actions={
          tab !== 'backup' && tab !== 'appearance' && tab !== 'about' ? (
            <Button onClick={() => void save()}>
              <Save className="h-4 w-4" strokeWidth={1.8} />
              Speichern
            </Button>
          ) : null
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              tab === item.id ? 'bg-accent-fill text-white' : 'border border-line bg-control text-ink hover:bg-paper'
            }`}
            onClick={() => {
              setTab(item.id)
              setError('')
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'company' ? (
        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Firmenname">
              <Input
                value={draft.company.companyName}
                onChange={(event) => patch('company', { ...draft.company, companyName: event.target.value })}
              />
            </Field>
            <Field label="Rechtsform">
              <Input
                value={draft.company.legalForm}
                onChange={(event) => patch('company', { ...draft.company, legalForm: event.target.value })}
              />
            </Field>
            <Field label="Strasse">
              <Input
                value={draft.company.street}
                onChange={(event) => patch('company', { ...draft.company, street: event.target.value })}
              />
            </Field>
            <Field label="PLZ">
              <Input
                value={draft.company.zip}
                onChange={(event) => patch('company', { ...draft.company, zip: event.target.value })}
              />
            </Field>
            <Field label="Ort">
              <Input
                value={draft.company.city}
                onChange={(event) => patch('company', { ...draft.company, city: event.target.value })}
              />
            </Field>
            <Field label="Land">
              <Input
                value={draft.company.country}
                onChange={(event) => patch('company', { ...draft.company, country: event.target.value })}
              />
            </Field>
            <Field label="E-Mail">
              <Input
                value={draft.company.email}
                onChange={(event) => patch('company', { ...draft.company, email: event.target.value })}
              />
            </Field>
            <Field label="Telefon">
              <Input
                value={draft.company.phone}
                onChange={(event) => patch('company', { ...draft.company, phone: event.target.value })}
              />
            </Field>
            <Field label="Website">
              <Input
                value={draft.company.website}
                onChange={(event) => patch('company', { ...draft.company, website: event.target.value })}
              />
            </Field>
            <Field label="MWST-Nummer">
              <Input
                value={draft.company.vatNumber}
                onChange={(event) => patch('company', { ...draft.company, vatNumber: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Fusszeile">
            <Textarea
              value={draft.company.footerText}
              onChange={(event) => patch('company', { ...draft.company, footerText: event.target.value })}
            />
          </Field>
          <Field label="Logo">
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center rounded-xl border border-line bg-control px-3.5 py-2 text-sm font-medium hover:bg-paper">
                Logo auswählen
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void onLogoChange(event.target.files?.[0])}
                />
              </label>
              <span className="text-sm text-muted">
                {draft.company.logoDataUrl ? 'Logo hinterlegt' : 'Keine Datei ausgewählt'}
              </span>
            </div>
          </Field>
          {draft.company.logoDataUrl ? (
            <img src={draft.company.logoDataUrl} alt="Logo-Vorschau" className="h-16 rounded-xl bg-control object-contain" />
          ) : null}
        </Card>
      ) : null}

      {tab === 'bank' ? (
        <Card className="grid gap-3 md:grid-cols-2">
          <Field label="Kontoinhaber">
            <Input
              value={draft.bank.accountHolder}
              onChange={(event) => patch('bank', { ...draft.bank, accountHolder: event.target.value })}
            />
          </Field>
          <Field label="Bank">
            <Input
              value={draft.bank.bankName}
              onChange={(event) => patch('bank', { ...draft.bank, bankName: event.target.value })}
            />
          </Field>
          <Field label="IBAN">
            <Input
              value={draft.bank.iban}
              onChange={(event) => patch('bank', { ...draft.bank, iban: event.target.value })}
            />
          </Field>
          <Field label="QR-IBAN (optional)">
            <Input
              value={draft.bank.qrIban}
              onChange={(event) => patch('bank', { ...draft.bank, qrIban: event.target.value })}
            />
          </Field>
          <Field label="BIC">
            <Input
              value={draft.bank.bic}
              onChange={(event) => patch('bank', { ...draft.bank, bic: event.target.value })}
            />
          </Field>
          <Field label="Zahlungsziel in Tagen">
            <Input
              type="number"
              value={draft.bank.defaultPaymentTermsDays}
              onChange={(event) =>
                patch('bank', { ...draft.bank, defaultPaymentTermsDays: Number(event.target.value) })
              }
            />
          </Field>
          <Field label="Standardwährung">
            <Select
              value={draft.bank.defaultCurrency}
              onChange={(event) =>
                patch('bank', { ...draft.bank, defaultCurrency: event.target.value as CurrencyCode })
              }
            >
              <option value="CHF">CHF</option>
              <option value="EUR">EUR</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input
              type="checkbox"
              checked={draft.bank.roundFiveRappen}
              onChange={(event) => patch('bank', { ...draft.bank, roundFiveRappen: event.target.checked })}
            />
            CHF-Beträge auf 5 Rappen runden
          </label>
        </Card>
      ) : null}

      {tab === 'vat' ? (
        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="MWST-Modus">
              <Select
                value={draft.vat.vatMode}
                onChange={(event) => patch('vat', { ...draft.vat, vatMode: event.target.value as VatMode })}
              >
                <option value="vat_liable">MWST-pflichtig</option>
                <option value="not_vat_liable">Nicht MWST-pflichtig / Kleinunternehmen</option>
              </Select>
            </Field>
            <Field label="Standard-MWST-Satz">
              <Select
                value={draft.vat.defaultVatRateId}
                onChange={(event) => patch('vat', { ...draft.vat, defaultVatRateId: event.target.value })}
              >
                {draft.vat.rates.map((rate) => (
                  <option key={rate.id} value={rate.id}>
                    {rate.name} ({rate.rate.toFixed(1)}%)
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="space-y-2">
            {draft.vat.rates.map((rate, index) => (
              <div key={rate.id} className="grid gap-2 md:grid-cols-[1fr_140px_auto]">
                <Input
                  value={rate.name}
                  onChange={(event) => {
                    const rates = draft.vat.rates.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, name: event.target.value } : item
                    )
                    patch('vat', { ...draft.vat, rates })
                  }}
                />
                <Input
                  type="number"
                  step="0.1"
                  value={rate.rate}
                  onChange={(event) => {
                    const rates = draft.vat.rates.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, rate: Number(event.target.value) } : item
                    )
                    patch('vat', { ...draft.vat, rates })
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    patch('vat', { ...draft.vat, rates: draft.vat.rates.filter((_, itemIndex) => itemIndex !== index) })
                  }
                >
                  Entfernen
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const next: VatRate = { id: `custom-${Date.now()}`, name: 'Neuer Satz', rate: 0 }
              patch('vat', { ...draft.vat, rates: [...draft.vat.rates, next] })
            }}
          >
            MWST-Satz hinzufügen
          </Button>
        </Card>
      ) : null}

      {tab === 'numbers' ? (
        <Card className="space-y-4">
          {rangeKeys.map((key) => {
            const range = draft.numberRanges[key]
            return (
              <div key={key} className="rounded-xl border border-line p-3">
                <p className="mb-3 text-sm font-semibold">{NUMBER_RANGE_LABELS[key]}</p>
                <div className="grid gap-3 md:grid-cols-4">
                  <Field label="Präfix">
                    <Input
                      value={range.prefix}
                      onChange={(event) =>
                        patch('numberRanges', {
                          ...draft.numberRanges,
                          [key]: { ...range, prefix: event.target.value }
                        })
                      }
                    />
                  </Field>
                  <Field label="Muster">
                    <Input
                      value={range.pattern}
                      onChange={(event) =>
                        patch('numberRanges', {
                          ...draft.numberRanges,
                          [key]: { ...range, pattern: event.target.value }
                        })
                      }
                    />
                  </Field>
                  <Field label="Nächste Nummer">
                    <Input
                      type="number"
                      value={range.nextNumber}
                      onChange={(event) =>
                        patch('numberRanges', {
                          ...draft.numberRanges,
                          [key]: { ...range, nextNumber: Number(event.target.value) }
                        })
                      }
                    />
                  </Field>
                  <Field label="Stellen">
                    <Input
                      type="number"
                      value={range.padding}
                      onChange={(event) =>
                        patch('numberRanges', {
                          ...draft.numberRanges,
                          [key]: { ...range, padding: Number(event.target.value) }
                        })
                      }
                    />
                  </Field>
                </div>
                <p className="mt-2 text-xs text-muted">Vorschau: {previewNumberRange(range)}</p>
              </div>
            )
          })}
          <p className="text-xs text-muted">
            Platzhalter: {'{prefix}'}, {'{year}'}, {'{yy}'}, {'{number}'}, {'{number:4}'}
          </p>
        </Card>
      ) : null}

      {tab === 'modules' ? (
        <Card className="space-y-3">
          {(Object.keys(FEATURE_LABELS) as Array<keyof FeatureToggles>).map((key) => (
            <label key={key} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-sm">
              <span>{FEATURE_LABELS[key]}</span>
              <input
                type="checkbox"
                checked={draft.features[key]}
                onChange={(event) =>
                  patch('features', { ...draft.features, [key]: event.target.checked })
                }
              />
            </label>
          ))}
        </Card>
      ) : null}

      {tab === 'dunning' ? (
        <Card className="space-y-4">
          <p className="text-sm text-muted">
            Standardwerte für Zahlungserinnerung, 1. Mahnung und 2. Mahnung. Gebühr und Frist lassen sich beim Erstellen
            noch anpassen.
          </p>
          {(
            [
              ['level1', 'Zahlungserinnerung'],
              ['level2', '1. Mahnung'],
              ['level3', '2. Mahnung']
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-line p-3">
              <p className="mb-3 text-sm font-semibold">{label}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Frist in Tagen">
                  <Input
                    type="number"
                    value={(draft.dunning ?? DEFAULT_DUNNING_SETTINGS)[key].graceDays}
                    onChange={(event) =>
                      patch('dunning', {
                        ...(draft.dunning ?? DEFAULT_DUNNING_SETTINGS),
                        [key]: {
                          ...(draft.dunning ?? DEFAULT_DUNNING_SETTINGS)[key],
                          graceDays: Number(event.target.value)
                        }
                      })
                    }
                  />
                </Field>
                <Field label="Mahngebühr">
                  <Input
                    type="number"
                    step="0.05"
                    value={(draft.dunning ?? DEFAULT_DUNNING_SETTINGS)[key].feeAmount}
                    onChange={(event) =>
                      patch('dunning', {
                        ...(draft.dunning ?? DEFAULT_DUNNING_SETTINGS),
                        [key]: {
                          ...(draft.dunning ?? DEFAULT_DUNNING_SETTINGS)[key],
                          feeAmount: Number(event.target.value)
                        }
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {tab === 'appearance' ? (
        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold">Erscheinungsbild</p>
            <p className="mt-1 text-sm text-muted">Hell oder Dunkel, unabhängig von den Firmeneinstellungen.</p>
            <div className="mt-3 flex gap-2">
              <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
                Hell
              </Button>
              <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
                Dunkel
              </Button>
            </div>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-line px-3 py-3 text-sm">
            <span>
              <span className="block font-medium">Effekte & Animationen</span>
              <span className="text-muted">Konfetti, Übergänge und Zahlenanimationen. Standardmässig aktiv.</span>
            </span>
            <input
              type="checkbox"
              checked={effectsEnabled}
              onChange={(event) => setEffectsEnabled(event.target.checked)}
            />
          </label>
        </Card>
      ) : null}

      {tab === 'backup' ? (
        <Card className="space-y-4">
          <p className="text-sm text-muted">
            Exportiert alle Tabellen als JSON-Datei. Die Wiederherstellung ersetzt den lokalen Datenbestand.
          </p>
          <div className="flex gap-2">
            <Button onClick={() => void exportBackup()}>
              <DatabaseBackup className="h-4 w-4" strokeWidth={1.8} />
              Backup exportieren
            </Button>
            <Button variant="secondary" onClick={() => void importBackup()}>
              Backup wiederherstellen
            </Button>
          </div>
        </Card>
      ) : null}

      {tab === 'about' ? <AboutUpdatesCard /> : null}
    </div>
  )
}
