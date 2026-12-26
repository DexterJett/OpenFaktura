import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Repeat, Save } from 'lucide-react'
import { applyCustomerToRecurring, emptyRecurringTemplate } from '@shared/domain/documents'
import { formatDateDe, todayIsoDate } from '@shared/domain/dates'
import { isRecurringDue } from '@shared/domain/recurring'
import {
  RECURRING_INTERVAL_LABELS,
  type AppSettings,
  type CatalogItem,
  type CurrencyCode,
  type Customer,
  type RecurringInterval,
  type RecurringTemplate,
  type RecurringTemplateInput
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

export function RecurringPage({ settings }: { settings: AppSettings }) {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<RecurringTemplate[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'paused'>('all')
  const [dueCount, setDueCount] = useState(0)
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<RecurringTemplateInput>(emptyRecurringTemplate(settings))
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(
    () => templates.find((template) => template.id === selectedId) ?? null,
    [templates, selectedId]
  )

  async function load(search = query, filter = activeFilter): Promise<void> {
    const [rows, customerRows, catalogRows, due] = await Promise.all([
      window.openfaktura.recurring.list({
        query: search,
        active: filter === 'all' ? '' : filter === 'active'
      }),
      window.openfaktura.customers.list(),
      window.openfaktura.catalog.list(),
      window.openfaktura.recurring.dueCount()
    ])
    setTemplates(rows)
    setCustomers(customerRows)
    setCatalog(catalogRows)
    setDueCount(due)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyRecurringTemplate(settings))
    setError('')
  }

  function startEdit(template: RecurringTemplate): void {
    setSelectedId(template.id)
    setForm({
      title: template.title,
      customerId: template.customerId,
      siteStreet: template.siteStreet,
      siteZip: template.siteZip,
      siteCity: template.siteCity,
      siteNotes: template.siteNotes,
      interval: template.interval,
      startDate: template.startDate,
      nextRunDate: template.nextRunDate,
      endDate: template.endDate,
      active: template.active,
      autoMarkOpen: template.autoMarkOpen,
      currency: template.currency,
      notes: template.notes,
      items: template.items.map((item) => ({
        itemType: item.itemType,
        catalogItemId: item.catalogItemId,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        vatRate: item.vatRate
      }))
    })
    setError('')
  }

  function updateField<K extends keyof RecurringTemplateInput>(key: K, value: RecurringTemplateInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) => (customer ? applyCustomerToRecurring(current, customer) : { ...current, customerId }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.recurring.create(form)
        startEdit(created)
        toast.success(`Vorlage „${created.title}“ wurde angelegt.`)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.recurring.update(selectedId, form)
        startEdit(updated)
        toast.success('Vorlage wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function generateOne(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const invoice = await window.openfaktura.recurring.generateOne(selectedId)
      await load()
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: `Rechnung ${invoice.invoiceNumber} wurde aus der Vorlage erstellt.`
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function generateDue(): Promise<void> {
    try {
      const result = await window.openfaktura.recurring.generateDue()
      await load()
      toast.success(
        result.generatedCount === 0
          ? 'Es sind derzeit keine Vorlagen fällig.'
          : `${result.generatedCount} Rechnung${result.generatedCount === 1 ? '' : 'en'} wurden erstellt.`
      )
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function toggleActive(): Promise<void> {
    if (typeof selectedId !== 'number' || !selected) {
      return
    }
    try {
      const updated = await window.openfaktura.recurring.setActive(selectedId, !selected.active)
      startEdit(updated)
      toast.success(updated.active ? 'Vorlage ist wieder aktiv.' : 'Vorlage wurde pausiert.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diese Vorlage wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.recurring.delete(selectedId)
      setSelectedId(null)
      setForm(emptyRecurringTemplate(settings))
      toast.success('Vorlage wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Wiederkehrende Rechnungen"
        subtitle="Laufende Reinigungsverträge als Vorlage führen und fällige Rechnungen mit einem Klick erzeugen."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void generateDue()}>
              Fällige jetzt abrechnen
            </Button>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              Neue Vorlage
            </Button>
          </div>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {dueCount > 0 ? (
        <Banner tone="info">
          {dueCount} Vorlage{dueCount === 1 ? '' : 'n'} {dueCount === 1 ? 'ist' : 'sind'} fällig und können jetzt
          abgerechnet werden.
        </Banner>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                placeholder="Titel, Kunde oder Objekt"
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, activeFilter).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Status">
              <Select
                value={activeFilter}
                onChange={(event) => {
                  const value = event.target.value as 'all' | 'active' | 'paused'
                  setActiveFilter(value)
                  void load(query, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="all">Alle</option>
                <option value="active">Aktiv</option>
                <option value="paused">Pausiert</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {templates.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Vorlagen"
                text="Legen Sie eine wiederkehrende Rechnung für einen laufenden Vertrag an."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neue Vorlage
                  </Button>
                }
              />
            ) : (
              templates.map((template) => {
                const due = isRecurringDue(template, todayIsoDate())
                return (
                  <ListRow key={template.id} selected={selected?.id === template.id} onClick={() => startEdit(template)}>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{template.title}</p>
                      <StatusBadge status={template.active ? 'active' : 'paused'} label={template.active ? 'Aktiv' : 'Pausiert'} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {template.customerName} · {RECURRING_INTERVAL_LABELS[template.interval]} · nächste Rechnung{' '}
                      {formatDateDe(template.nextRunDate)}
                      {due ? ' · fällig' : ''}
                    </p>
                  </ListRow>
                )
              })
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Repeat className="h-5 w-5" strokeWidth={1.8} />}
              title="Keine Vorlage ausgewählt"
              text="Wählen Sie links eine Vorlage oder legen Sie eine neue an."
            />
          ) : (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault()
                void save()
              }}
            >
              <div className="grid gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field label="Titel">
                    <Input
                      required
                      value={form.title}
                      onChange={(event) => updateField('title', event.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Kunde">
                  <Select
                    required
                    value={form.customerId || ''}
                    onChange={(event) => onCustomerChange(Number(event.target.value))}
                  >
                    <option value="">Kunde wählen</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.companyName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Intervall">
                  <Select
                    value={form.interval}
                    onChange={(event) => updateField('interval', event.target.value as RecurringInterval)}
                  >
                    {Object.entries(RECURRING_INTERVAL_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Startdatum">
                  <Input
                    type="date"
                    value={form.startDate}
                    onChange={(event) => updateField('startDate', event.target.value)}
                  />
                </Field>
                <Field label="Nächste Rechnung">
                  <Input
                    type="date"
                    value={form.nextRunDate}
                    onChange={(event) => updateField('nextRunDate', event.target.value)}
                  />
                </Field>
                <Field label="Enddatum (optional)">
                  <Input
                    type="date"
                    value={form.endDate}
                    onChange={(event) => updateField('endDate', event.target.value)}
                  />
                </Field>
                <Field label="Währung">
                  <Select
                    value={form.currency}
                    onChange={(event) => updateField('currency', event.target.value as CurrencyCode)}
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) => updateField('active', event.target.checked)}
                  />
                  Aktiv
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.autoMarkOpen}
                    onChange={(event) => updateField('autoMarkOpen', event.target.checked)}
                  />
                  Erzeugte Rechnung direkt als offen markieren
                </label>
              </div>
              <CollapsibleAddressSection
                resetKey={selectedId ?? 'none'}
                customerId={form.customerId}
                address={form}
                includeBilling={false}
              >
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Einsatz- / Objektadresse</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Strasse">
                      <Input value={form.siteStreet} onChange={(event) => updateField('siteStreet', event.target.value)} />
                    </Field>
                    <Field label="PLZ">
                      <Input value={form.siteZip} onChange={(event) => updateField('siteZip', event.target.value)} />
                    </Field>
                    <Field label="Ort">
                      <Input value={form.siteCity} onChange={(event) => updateField('siteCity', event.target.value)} />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Objekt-Hinweise">
                        <Textarea
                          value={form.siteNotes}
                          onChange={(event) => updateField('siteNotes', event.target.value)}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              </CollapsibleAddressSection>
              <LineItemsEditor
                items={form.items}
                catalog={catalog}
                settings={settings}
                vatMode={settings.vat.vatMode}
                currency={form.currency}
                onChange={(items) => updateField('items', items)}
              />
              <Field label="Notizen">
                <Textarea value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  Speichern
                </Button>
                {typeof selectedId === 'number' ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => void generateOne()}>
                      Jetzt Rechnung erstellen
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => void toggleActive()}>
                      {selected?.active ? 'Pausieren' : 'Aktivieren'}
                    </Button>
                    <Button type="button" variant="danger" onClick={() => void remove()}>
                      Löschen
                    </Button>
                  </>
                ) : null}
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
