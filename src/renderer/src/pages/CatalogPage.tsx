import { useEffect, useMemo, useState } from 'react'
import { Package, Plus, Save } from 'lucide-react'
import { formatMoney } from '@shared/domain/money'
import {
  CATALOG_TYPE_LABELS,
  DEFAULT_UNITS,
  type AppSettings,
  type CatalogItem,
  type CatalogItemInput,
  type CatalogItemType
} from '@shared/types'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { emptyCatalogItem } from '../lib/empty'
import { errorMessage } from '../lib/errors'

export function CatalogPage({ settings }: { settings: AppSettings }) {
  const defaultVat =
    settings.vat.vatMode === 'not_vat_liable'
      ? 0
      : (settings.vat.rates.find((rate) => rate.id === settings.vat.defaultVatRateId)?.rate ?? 8.1)

  const [items, setItems] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<CatalogItemType | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<CatalogItemInput>(emptyCatalogItem(defaultVat))
  const [customUnit, setCustomUnit] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? null, [items, selectedId])

  async function load(search = query, type = typeFilter): Promise<void> {
    setItems(await window.openfaktura.catalog.list(search, type))
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyCatalogItem(defaultVat))
    setCustomUnit(false)
    setError('')
  }

  function startEdit(item: CatalogItem): void {
    setSelectedId(item.id)
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = item
    setForm(input)
    setCustomUnit(Boolean(item.unit) && !DEFAULT_UNITS.includes(item.unit as (typeof DEFAULT_UNITS)[number]))
    setError('')
  }

  function updateField<K extends keyof CatalogItemInput>(key: K, value: CatalogItemInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(): Promise<void> {
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.catalog.create(form)
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = created
        setForm(input)
        setSelectedId(created.id)
        toast.success('Katalogeintrag wurde angelegt.')
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.catalog.update(selectedId, form)
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = updated
        setForm(input)
        toast.success('Katalogeintrag wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diesen Katalogeintrag wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.catalog.delete(selectedId)
      setSelectedId(null)
      toast.success('Katalogeintrag wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Leistungs- & Produktkatalog"
        subtitle="Dienstleistungen, Produkte und Freitext-Vorlagen für Angebote und Rechnungen."
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            Neuer Eintrag
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, typeFilter).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Typ">
              <Select
                value={typeFilter}
                onChange={(event) => {
                  const value = event.target.value as CatalogItemType | ''
                  setTypeFilter(value)
                  void load(query, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="">Alle</option>
                <option value="service">Dienstleistung</option>
                <option value="product">Produkt</option>
                <option value="text">Freitext</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {items.length === 0 ? (
              <EmptyState
                icon={<Package className="h-5 w-5" strokeWidth={1.8} />}
                title="Katalog ist leer"
                text="Erfassen Sie Leistungen wie Stunden, Pauschalen oder m²."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neuer Eintrag
                  </Button>
                }
              />
            ) : (
              items.map((item) => (
                <ListRow key={item.id} selected={selected?.id === item.id} onClick={() => startEdit(item)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{item.name}</p>
                    <span className="text-xs text-muted">{CATALOG_TYPE_LABELS[item.itemType]}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {item.sku ? `${item.sku} · ` : ''}
                    {item.unit || 'ohne Einheit'} · {formatMoney(item.defaultUnitPrice, settings.bank.defaultCurrency)}
                  </p>
                </ListRow>
              ))
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Package className="h-5 w-5" strokeWidth={1.8} />}
              title="Kein Eintrag ausgewählt"
              text="Wählen Sie links einen Katalogeintrag oder legen Sie einen neuen an."
            />
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                void save()
              }}
            >
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Typ">
                  <Select
                    value={form.itemType}
                    onChange={(event) => {
                      const itemType = event.target.value as CatalogItemType
                      setForm((current) => ({
                        ...current,
                        itemType,
                        unit:
                          itemType === 'product' && current.unit === 'Std.'
                            ? 'Stk.'
                            : itemType === 'service' && current.unit === 'Stk.'
                              ? 'Std.'
                              : current.unit
                      }))
                    }}
                  >
                    <option value="service">Dienstleistung</option>
                    <option value="product">Produkt</option>
                    <option value="text">Freitext-Vorlage</option>
                  </Select>
                </Field>
                <Field label="Artikelnummer">
                  <Input value={form.sku} onChange={(event) => updateField('sku', event.target.value)} />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Bezeichnung">
                    <Input required value={form.name} onChange={(event) => updateField('name', event.target.value)} />
                  </Field>
                </div>
                <Field label="Einheit">
                  {customUnit ? (
                    <Input value={form.unit} onChange={(event) => updateField('unit', event.target.value)} />
                  ) : (
                    <Select
                      value={form.unit}
                      onChange={(event) => {
                        if (event.target.value === '__custom') {
                          setCustomUnit(true)
                          updateField('unit', '')
                          return
                        }
                        updateField('unit', event.target.value)
                      }}
                    >
                      {DEFAULT_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                      <option value="__custom">Eigene Einheit</option>
                    </Select>
                  )}
                </Field>
                <Field label="Standardpreis">
                  <Input
                    type="number"
                    step="0.01"
                    value={form.defaultUnitPrice}
                    onChange={(event) => updateField('defaultUnitPrice', Number(event.target.value))}
                  />
                </Field>
                <Field label="MWST-Satz">
                  <Select
                    value={String(form.defaultVatRate)}
                    onChange={(event) => updateField('defaultVatRate', Number(event.target.value))}
                    disabled={settings.vat.vatMode === 'not_vat_liable'}
                  >
                    {settings.vat.rates.map((rate) => (
                      <option key={rate.id} value={rate.rate}>
                        {rate.name} ({rate.rate.toFixed(1)}%)
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Beschreibung">
                <Textarea
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit">
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  Speichern
                </Button>
                {typeof selectedId === 'number' ? (
                  <Button type="button" variant="danger" onClick={() => void remove()}>
                    Löschen
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
