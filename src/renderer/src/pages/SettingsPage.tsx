import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_DUNNING_SETTINGS } from '@shared/defaults'
import { previewNumberRange } from '@shared/domain/numberRange'
import {
  APP_LOCALES,
  LOCALE_NATIVE_NAMES,
  resolveUiLocale,
  translate,
  type AppLocale,
  type UiLanguageSetting
} from '@shared/i18n'
import {
  type AppSettings,
  type CurrencyCode,
  type FeatureToggles,
  type NumberRangeKey,
  type VatMode,
  type VatRate
} from '@shared/types'
import { DatabaseBackup, Save } from 'lucide-react'
import { AboutUpdatesCard } from '../components/AboutUpdatesCard'
import { ImportSettingsCard } from '../components/ImportSettingsCard'
import { Banner, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { useEffectsPreference } from '../hooks/useEffectsPreference'
import { useToast } from '../components/ToastProvider'
import { useTheme } from '../theme/ThemeProvider'
import { useI18n } from '../i18n/I18nProvider'

const TABS = [
  { id: 'company', labelKey: 'settings.tabs.company' },
  { id: 'bank', labelKey: 'settings.tabs.bank' },
  { id: 'vat', labelKey: 'settings.tabs.vat' },
  { id: 'numbers', labelKey: 'settings.tabs.numbers' },
  { id: 'modules', labelKey: 'settings.tabs.modules' },
  { id: 'dunning', labelKey: 'settings.tabs.dunning' },
  { id: 'language', labelKey: 'settings.tabs.language' },
  { id: 'appearance', labelKey: 'settings.tabs.appearance' },
  { id: 'import', labelKey: 'settings.tabs.import' },
  { id: 'backup', labelKey: 'settings.tabs.backup' },
  { id: 'about', labelKey: 'settings.tabs.about' }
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
  const { t, systemLocale } = useI18n()
  const [effectsEnabled, setEffectsEnabled] = useEffectsPreference()

  const rangeKeys = useMemo(
    () => ['customers', 'quotes', 'orders', 'invoices', 'credit_notes', 'work_reports'] as NumberRangeKey[],
    []
  )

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
      toast.success(t('settings.saved'))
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
        toast.success(t('settings.backupSaved', { path: result.filePath ?? '' }))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function importBackup(): Promise<void> {
    if (!window.confirm(t('settings.confirmRestore'))) {
      return
    }
    setError('')
    try {
      const result = await window.openfaktura.backup.import()
      if (!result.canceled) {
        const refreshed = await window.openfaktura.settings.get()
        setDraft(refreshed)
        onSaved(refreshed)
        toast.success(t('settings.backupRestored'))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={
          tab !== 'backup' && tab !== 'appearance' && tab !== 'about' && tab !== 'language' && tab !== 'import' ? (
            <Button onClick={() => void save()}>
              <Save className="h-4 w-4" strokeWidth={1.8} />
              {t('common.save')}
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
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      {tab === 'company' ? (
        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('settings.companyName')}>
              <Input
                value={draft.company.companyName}
                onChange={(event) => patch('company', { ...draft.company, companyName: event.target.value })}
              />
            </Field>
            <Field label={t('settings.legalForm')}>
              <Input
                value={draft.company.legalForm}
                onChange={(event) => patch('company', { ...draft.company, legalForm: event.target.value })}
              />
            </Field>
            <Field label={t('common.street')}>
              <Input
                value={draft.company.street}
                onChange={(event) => patch('company', { ...draft.company, street: event.target.value })}
              />
            </Field>
            <Field label={t('common.zip')}>
              <Input
                value={draft.company.zip}
                onChange={(event) => patch('company', { ...draft.company, zip: event.target.value })}
              />
            </Field>
            <Field label={t('common.city')}>
              <Input
                value={draft.company.city}
                onChange={(event) => patch('company', { ...draft.company, city: event.target.value })}
              />
            </Field>
            <Field label={t('common.country')}>
              <Input
                value={draft.company.country}
                onChange={(event) => patch('company', { ...draft.company, country: event.target.value })}
              />
            </Field>
            <Field label={t('common.email')}>
              <Input
                value={draft.company.email}
                onChange={(event) => patch('company', { ...draft.company, email: event.target.value })}
              />
            </Field>
            <Field label={t('common.phone')}>
              <Input
                value={draft.company.phone}
                onChange={(event) => patch('company', { ...draft.company, phone: event.target.value })}
              />
            </Field>
            <Field label={t('settings.website')}>
              <Input
                value={draft.company.website}
                onChange={(event) => patch('company', { ...draft.company, website: event.target.value })}
              />
            </Field>
            <Field label={t('settings.vatNumber')}>
              <Input
                value={draft.company.vatNumber}
                onChange={(event) => patch('company', { ...draft.company, vatNumber: event.target.value })}
              />
            </Field>
          </div>
          <Field label={t('settings.footer')}>
            <Textarea
              value={draft.company.footerText}
              onChange={(event) => patch('company', { ...draft.company, footerText: event.target.value })}
            />
          </Field>
          <Field label={t('settings.logo')}>
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center rounded-xl border border-line bg-control px-3.5 py-2 text-sm font-medium hover:bg-paper">
                {t('settings.chooseLogo')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void onLogoChange(event.target.files?.[0])}
                />
              </label>
              <span className="text-sm text-muted">
                {draft.company.logoDataUrl ? t('settings.logoPresent') : t('settings.noFile')}
              </span>
            </div>
          </Field>
          {draft.company.logoDataUrl ? (
            <img src={draft.company.logoDataUrl} alt={t('settings.logoPreview')} className="h-16 rounded-xl bg-control object-contain" />
          ) : null}
        </Card>
      ) : null}

      {tab === 'bank' ? (
        <Card className="grid gap-3 md:grid-cols-2">
          <Field label={t('settings.accountHolder')}>
            <Input
              value={draft.bank.accountHolder}
              onChange={(event) => patch('bank', { ...draft.bank, accountHolder: event.target.value })}
            />
          </Field>
          <Field label={t('settings.bank')}>
            <Input
              value={draft.bank.bankName}
              onChange={(event) => patch('bank', { ...draft.bank, bankName: event.target.value })}
            />
          </Field>
          <Field label={t('settings.iban')}>
            <Input
              value={draft.bank.iban}
              onChange={(event) => patch('bank', { ...draft.bank, iban: event.target.value })}
            />
          </Field>
          <Field label={t('settings.qrIban')}>
            <Input
              value={draft.bank.qrIban}
              onChange={(event) => patch('bank', { ...draft.bank, qrIban: event.target.value })}
            />
          </Field>
          <Field label={t('settings.bic')}>
            <Input
              value={draft.bank.bic}
              onChange={(event) => patch('bank', { ...draft.bank, bic: event.target.value })}
            />
          </Field>
          <Field label={t('settings.paymentTerms')}>
            <Input
              type="number"
              value={draft.bank.defaultPaymentTermsDays}
              onChange={(event) =>
                patch('bank', { ...draft.bank, defaultPaymentTermsDays: Number(event.target.value) })
              }
            />
          </Field>
          <Field label={t('settings.defaultCurrency')}>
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
            {t('settings.roundFiveRappen')}
          </label>
        </Card>
      ) : null}

      {tab === 'vat' ? (
        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('settings.vatMode')}>
              <Select
                value={draft.vat.vatMode}
                onChange={(event) => patch('vat', { ...draft.vat, vatMode: event.target.value as VatMode })}
              >
                <option value="vat_liable">{t('settings.vatLiable')}</option>
                <option value="not_vat_liable">{t('settings.notVatLiable')}</option>
              </Select>
            </Field>
            <Field label={t('settings.defaultVatRate')}>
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
                  {t('common.remove')}
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const next: VatRate = { id: `custom-${Date.now()}`, name: t('settings.newRate'), rate: 0 }
              patch('vat', { ...draft.vat, rates: [...draft.vat.rates, next] })
            }}
          >
            {t('settings.addVatRate')}
          </Button>
        </Card>
      ) : null}

      {tab === 'numbers' ? (
        <Card className="space-y-4">
          {rangeKeys.map((key) => {
            const range = draft.numberRanges[key]
            return (
              <div key={key} className="rounded-xl border border-line p-3">
                <p className="mb-3 text-sm font-semibold">{t(`labels.numberRanges.${key}`)}</p>
                <div className="grid gap-3 md:grid-cols-4">
                  <Field label={t('settings.prefix')}>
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
                  <Field label={t('settings.pattern')}>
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
                  <Field label={t('settings.nextNumber')}>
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
                  <Field label={t('settings.padding')}>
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
                <p className="mt-2 text-xs text-muted">{t('settings.preview', { value: previewNumberRange(range) })}</p>
              </div>
            )
          })}
          <p className="text-xs text-muted">
            {t('settings.placeholders', { prefix: '{prefix}', year: '{year}', yy: '{yy}', number: '{number}', numberPad: '{number:4}' })}
          </p>
        </Card>
      ) : null}

      {tab === 'modules' ? (
        <Card className="space-y-3">
          {(Object.keys(draft.features) as Array<keyof FeatureToggles>).map((key) => (
            <label key={key} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-sm">
              <span>{t(`labels.features.${key}`)}</span>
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
            {t('settings.dunningHint')}
          </p>
          {(
            [
              ['level1', t('labels.dunningLevel.1')],
              ['level2', t('labels.dunningLevel.2')],
              ['level3', t('labels.dunningLevel.3')]
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-line p-3">
              <p className="mb-3 text-sm font-semibold">{label}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t('settings.graceDays')}>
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
                <Field label={t('settings.dunningFee')}>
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

      {tab === 'language' ? (
        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold">{t('settings.languageTitle')}</p>
            <p className="mt-1 text-sm text-muted">{t('settings.languageHint')}</p>
          </div>
          <Field label={t('settings.uiLanguage')}>
            <Select
              value={draft.uiLanguage}
              onChange={(event) => {
                const uiLanguage = event.target.value as UiLanguageSetting
                const next = { ...draft, uiLanguage }
                setDraft(next)
                void window.openfaktura.settings.update(next).then((saved) => {
                  setDraft(saved)
                  onSaved(saved)
                  toast.success(
                    translate(resolveUiLocale(saved.uiLanguage, systemLocale), 'settings.languageSaved')
                  )
                }).catch((err: unknown) => setError(errorMessage(err)))
              }}
            >
              <option value="system">{t('settings.uiLanguageSystem')}</option>
              {APP_LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {LOCALE_NATIVE_NAMES[locale]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('settings.documentLanguage')}>
            <Select
              value={draft.documentLanguage}
              onChange={(event) => {
                const documentLanguage = event.target.value as AppLocale
                const next = { ...draft, documentLanguage }
                setDraft(next)
                void window.openfaktura.settings.update(next).then((saved) => {
                  setDraft(saved)
                  onSaved(saved)
                  toast.success(
                    translate(resolveUiLocale(saved.uiLanguage, systemLocale), 'settings.languageSaved')
                  )
                }).catch((err: unknown) => setError(errorMessage(err)))
              }}
            >
              {APP_LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {LOCALE_NATIVE_NAMES[locale]}
                </option>
              ))}
            </Select>
          </Field>
        </Card>
      ) : null}

      {tab === 'appearance' ? (
        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold">{t('settings.appearanceTitle')}</p>
            <p className="mt-1 text-sm text-muted">{t('settings.appearanceHint')}</p>
            <div className="mt-3 flex gap-2">
              <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
                {t('theme.light')}
              </Button>
              <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
                {t('theme.dark')}
              </Button>
            </div>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-line px-3 py-3 text-sm">
            <span>
              <span className="block font-medium">{t('settings.effectsTitle')}</span>
              <span className="text-muted">{t('settings.effectsHint')}</span>
            </span>
            <input
              type="checkbox"
              checked={effectsEnabled}
              onChange={(event) => setEffectsEnabled(event.target.checked)}
            />
          </label>
        </Card>
      ) : null}

      {tab === 'import' ? <ImportSettingsCard /> : null}

      {tab === 'backup' ? (
        <Card className="space-y-4">
          <p className="text-sm text-muted">
            {t('settings.backupHint')}
          </p>
          <div className="flex gap-2">
            <Button onClick={() => void exportBackup()}>
              <DatabaseBackup className="h-4 w-4" strokeWidth={1.8} />
              {t('settings.exportBackup')}
            </Button>
            <Button variant="secondary" onClick={() => void importBackup()}>
              {t('settings.restoreBackup')}
            </Button>
          </div>
        </Card>
      ) : null}

      {tab === 'about' ? <AboutUpdatesCard /> : null}
    </div>
  )
}
