import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileDown, FileOutput, FileText, Plus, Save } from 'lucide-react'
import { applyCustomerToQuote, emptyQuote } from '@shared/domain/documents'
import { formatDateDe } from '@shared/domain/dates'
import { formatMoney } from '@shared/domain/money'
import {
  QUOTE_STATUS_LABELS,
  type AppSettings,
  type CatalogItem,
  type CurrencyCode,
  type Customer,
  type Quote,
  type QuoteInput,
  type QuoteStatus
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { triggerCelebration } from '../components/CelebrationEffect'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

const STATUS_FILTERS: Array<{ id: QuoteStatus | ''; label: string }> = [
  { id: '', label: 'Alle' },
  { id: 'draft', label: 'Entwurf' },
  { id: 'sent', label: 'Versendet' },
  { id: 'accepted', label: 'Angenommen' },
  { id: 'rejected', label: 'Abgelehnt' },
  { id: 'expired', label: 'Abgelaufen' }
]

export function QuotesPage({ settings }: { settings: AppSettings }) {
  const navigate = useNavigate()
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<QuoteStatus | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<QuoteInput>(emptyQuote(settings))
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => quotes.find((quote) => quote.id === selectedId) ?? null, [quotes, selectedId])
  const locked = selected?.status === 'accepted' || Boolean(selected?.convertedOrderId || selected?.convertedInvoiceId)

  async function load(search = query, statusFilter = status): Promise<void> {
    const [quoteRows, customerRows, catalogRows] = await Promise.all([
      window.openfaktura.quotes.list({ query: search, status: statusFilter }),
      window.openfaktura.customers.list(),
      window.openfaktura.catalog.list()
    ])
    setQuotes(quoteRows)
    setCustomers(customerRows)
    setCatalog(catalogRows)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyQuote(settings))
    setError('')
  }

  function startEdit(quote: Quote): void {
    setSelectedId(quote.id)
    setForm({
      customerId: quote.customerId,
      billingName: quote.billingName,
      billingStreet: quote.billingStreet,
      billingZip: quote.billingZip,
      billingCity: quote.billingCity,
      billingCountry: quote.billingCountry,
      siteStreet: quote.siteStreet,
      siteZip: quote.siteZip,
      siteCity: quote.siteCity,
      siteNotes: quote.siteNotes,
      issueDate: quote.issueDate,
      validUntil: quote.validUntil,
      status: quote.status,
      currency: quote.currency,
      notes: quote.notes,
      items: quote.items.map((item) => ({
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

  function updateField<K extends keyof QuoteInput>(key: K, value: QuoteInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) => (customer ? applyCustomerToQuote(current, customer) : { ...current, customerId }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.quotes.create(form)
        startEdit(created)
        toast.success(`Angebot ${created.quoteNumber} wurde angelegt.`)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.quotes.update(selectedId, form)
        startEdit(updated)
        toast.success('Angebot wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function convertToOrder(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const order = await window.openfaktura.quotes.convertToOrder(selectedId)
      navigate('/auftraege', {
        state: { notice: `Auftrag ${order.orderNumber} wurde aus dem Angebot erstellt.` }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function convertToInvoice(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const invoice = await window.openfaktura.quotes.convertToInvoice(selectedId)
      triggerCelebration('sparkle')
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: `Rechnung ${invoice.invoiceNumber} wurde aus dem Angebot erstellt.`
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function exportPdf(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const result = await window.openfaktura.quotes.exportPdf(selectedId)
      if (!result.canceled) {
        toast.success(`PDF gespeichert: ${result.filePath}`)
        triggerCelebration('burst')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Dieses Angebot wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.quotes.delete(selectedId)
      setSelectedId(null)
      setForm(emptyQuote(settings))
      toast.success('Angebot wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Angebote / Offerten"
        subtitle="Offerten erstellen, Gültigkeit überwachen und mit einem Klick in Auftrag oder Rechnung umwandeln."
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            Neues Angebot
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                placeholder="Nummer, Kunde oder Objekt"
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, status).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Status">
              <Select
                value={status}
                onChange={(event) => {
                  const value = event.target.value as QuoteStatus | ''
                  setStatus(value)
                  void load(query, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                {STATUS_FILTERS.map((filter) => (
                  <option key={filter.label} value={filter.id}>
                    {filter.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {quotes.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Angebote"
                text="Legen Sie die erste Offerte an oder passen Sie Suche und Filter an."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neues Angebot
                  </Button>
                }
              />
            ) : (
              quotes.map((quote) => (
                <ListRow key={quote.id} selected={selected?.id === quote.id} onClick={() => startEdit(quote)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{quote.billingName || quote.customerName}</p>
                    <span className="text-xs text-muted">{quote.quoteNumber}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={quote.status} label={QUOTE_STATUS_LABELS[quote.status]} />
                    <p className="text-sm text-muted">
                      {formatMoney(quote.grandTotal, quote.currency)} · gültig bis {formatDateDe(quote.validUntil)}
                    </p>
                  </div>
                </ListRow>
              ))
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" strokeWidth={1.8} />}
              title="Kein Angebot ausgewählt"
              text="Wählen Sie links ein Angebot oder legen Sie ein neues an."
            />
          ) : (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault()
                void save()
              }}
            >
              {selected ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{selected.quoteNumber}</span>
                  <StatusBadge status={selected.status} label={QUOTE_STATUS_LABELS[selected.status]} />
                </div>
              ) : null}
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Kunde">
                  <Select
                    required
                    disabled={locked}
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
                <Field label="Status">
                  <Select
                    disabled={locked}
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value as QuoteStatus)}
                  >
                    {Object.entries(QUOTE_STATUS_LABELS)
                      .filter(([value]) => value !== 'expired' || form.status === 'expired')
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Angebotsdatum">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.issueDate}
                    onChange={(event) => updateField('issueDate', event.target.value)}
                  />
                </Field>
                <Field label="Gültig bis">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.validUntil}
                    onChange={(event) => updateField('validUntil', event.target.value)}
                  />
                </Field>
                <Field label="Währung">
                  <Select
                    disabled={locked}
                    value={form.currency}
                    onChange={(event) => updateField('currency', event.target.value as CurrencyCode)}
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
              </div>
              <CollapsibleAddressSection
                resetKey={selectedId ?? 'none'}
                customerId={form.customerId}
                address={form}
              >
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Angebotsadresse</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Name">
                      <Input
                        disabled={locked}
                        value={form.billingName}
                        onChange={(event) => updateField('billingName', event.target.value)}
                      />
                    </Field>
                    <Field label="Strasse">
                      <Input
                        disabled={locked}
                        value={form.billingStreet}
                        onChange={(event) => updateField('billingStreet', event.target.value)}
                      />
                    </Field>
                    <Field label="PLZ">
                      <Input
                        disabled={locked}
                        value={form.billingZip}
                        onChange={(event) => updateField('billingZip', event.target.value)}
                      />
                    </Field>
                    <Field label="Ort">
                      <Input
                        disabled={locked}
                        value={form.billingCity}
                        onChange={(event) => updateField('billingCity', event.target.value)}
                      />
                    </Field>
                    <Field label="Land">
                      <Input
                        disabled={locked}
                        value={form.billingCountry}
                        onChange={(event) => updateField('billingCountry', event.target.value)}
                      />
                    </Field>
                  </div>
                </div>
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Einsatz- / Objektadresse</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Strasse">
                      <Input
                        disabled={locked}
                        value={form.siteStreet}
                        onChange={(event) => updateField('siteStreet', event.target.value)}
                      />
                    </Field>
                    <Field label="PLZ">
                      <Input
                        disabled={locked}
                        value={form.siteZip}
                        onChange={(event) => updateField('siteZip', event.target.value)}
                      />
                    </Field>
                    <Field label="Ort">
                      <Input
                        disabled={locked}
                        value={form.siteCity}
                        onChange={(event) => updateField('siteCity', event.target.value)}
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Objekt-Hinweise">
                        <Textarea
                          disabled={locked}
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
                vatMode={selected?.vatMode ?? settings.vat.vatMode}
                currency={form.currency}
                disabled={locked}
                onChange={(items) => updateField('items', items)}
              />
              <Field label="Notizen">
                <Textarea
                  disabled={locked}
                  value={form.notes}
                  onChange={(event) => updateField('notes', event.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                {!locked ? (
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" strokeWidth={1.8} />
                    Speichern
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && !locked && selected?.status !== 'rejected' ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => void convertToOrder()}>
                      In Auftrag umwandeln
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => void convertToInvoice()}>
                      <FileOutput className="h-4 w-4" strokeWidth={1.8} />
                      In Rechnung umwandeln
                    </Button>
                  </>
                ) : null}
                {typeof selectedId === 'number' ? (
                  <Button type="button" variant="secondary" onClick={() => void exportPdf()}>
                    <FileDown className="h-4 w-4" strokeWidth={1.8} />
                    PDF exportieren
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && !locked ? (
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
