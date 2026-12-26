import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, FileDown, FileText, Plus, Save } from 'lucide-react'
import { applyCustomerToInvoice, emptyInvoice } from '@shared/domain/documents'
import { formatDateDe, todayIsoDate } from '@shared/domain/dates'
import { formatMoney } from '@shared/domain/money'
import {
  INVOICE_DOCUMENT_TYPE_LABELS,
  INVOICE_STATUS_LABELS,
  type AppSettings,
  type CatalogItem,
  type CurrencyCode,
  type Customer,
  type Invoice,
  type InvoiceDocumentType,
  type InvoiceInput,
  type InvoiceStatus,
  type QrBillReadiness
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { triggerCelebration } from '../components/CelebrationEffect'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

const STATUS_FILTERS: Array<{ id: InvoiceStatus | ''; label: string }> = [
  { id: '', label: 'Alle' },
  { id: 'draft', label: 'Entwurf' },
  { id: 'open', label: 'Offen' },
  { id: 'paid', label: 'Bezahlt' },
  { id: 'overdue', label: 'Überfällig' },
  { id: 'canceled', label: 'Storniert' }
]

export function InvoicesPage({
  settings,
  documentType = ''
}: {
  settings: AppSettings
  documentType?: InvoiceDocumentType | ''
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<InvoiceStatus | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<InvoiceInput>(emptyInvoice(settings))
  const [paidDate, setPaidDate] = useState(todayIsoDate())
  const [qrStatus, setQrStatus] = useState<QrBillReadiness | null>(null)
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(
    () => invoices.find((invoice) => invoice.id === selectedId) ?? null,
    [invoices, selectedId]
  )
  const locked = selected?.status === 'paid' || selected?.status === 'canceled'
  const title = documentType === 'credit_note' ? 'Gutschriften' : 'Rechnungen'

  async function load(search = query, statusFilter = status): Promise<void> {
    const [invoiceRows, customerRows, catalogRows, qr] = await Promise.all([
      window.openfaktura.invoices.list({
        query: search,
        status: statusFilter,
        documentType
      }),
      window.openfaktura.customers.list(),
      window.openfaktura.catalog.list(),
      window.openfaktura.invoices.qrBillStatus()
    ])
    setInvoices(invoiceRows)
    setCustomers(customerRows)
    setCatalog(catalogRows)
    setQrStatus(qr)
  }

  useEffect(() => {
    const state = location.state as { invoiceId?: number; notice?: string } | null
    void load()
      .then(async () => {
        if (state?.invoiceId) {
          const invoice = await window.openfaktura.invoices.get(state.invoiceId)
          if (invoice) {
            startEdit(invoice)
          }
        }
        if (state?.notice) {
          toast.success(state.notice)
        }
        if (state?.invoiceId || state?.notice) {
          navigate(location.pathname, { replace: true, state: null })
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [documentType])

  function startCreate(): void {
    setSelectedId('new')
    setForm({
      ...emptyInvoice(settings),
      documentType: documentType === 'credit_note' ? 'credit_note' : 'invoice'
    })
    setError('')
  }

  function startEdit(invoice: Invoice): void {
    setSelectedId(invoice.id)
    setForm({
      documentType: invoice.documentType,
      orderId: invoice.orderId,
      relatedInvoiceId: invoice.relatedInvoiceId,
      customerId: invoice.customerId,
      billingName: invoice.billingName,
      billingStreet: invoice.billingStreet,
      billingZip: invoice.billingZip,
      billingCity: invoice.billingCity,
      billingCountry: invoice.billingCountry,
      siteStreet: invoice.siteStreet,
      siteZip: invoice.siteZip,
      siteCity: invoice.siteCity,
      siteNotes: invoice.siteNotes,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      paidDate: invoice.paidDate,
      status: invoice.status,
      currency: invoice.currency,
      notes: invoice.notes,
      items: invoice.items.map((item) => ({
        itemType: item.itemType,
        catalogItemId: item.catalogItemId,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        vatRate: item.vatRate
      }))
    })
    setPaidDate(invoice.paidDate || todayIsoDate())
    setError('')
  }

  function updateField<K extends keyof InvoiceInput>(key: K, value: InvoiceInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) => (customer ? applyCustomerToInvoice(current, customer) : { ...current, customerId }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.invoices.create(form)
        startEdit(created)
        toast.success(`${INVOICE_DOCUMENT_TYPE_LABELS[created.documentType]} ${created.invoiceNumber} wurde angelegt.`)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.invoices.update(selectedId, form)
        startEdit(updated)
        toast.success('Beleg wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function runAction(action: () => Promise<Invoice>, success: string): Promise<boolean> {
    setError('')
    try {
      const updated = await action()
      startEdit(updated)
      toast.success(success)
      await load()
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    }
  }

  async function exportPdf(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    setError('')
    try {
      const result = await window.openfaktura.invoices.exportPdf(selectedId)
      if (!result.canceled) {
        toast.success(`PDF gespeichert: ${result.filePath}`)
        triggerCelebration('burst')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diesen Entwurf wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.invoices.delete(selectedId)
      setSelectedId(null)
      toast.success('Entwurf wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={title}
        subtitle="Belege stellen, Zahlungen verfolgen und als PDF mit optionaler QR-Rechnung speichern."
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {documentType === 'credit_note' ? 'Neue Gutschrift' : 'Neue Rechnung'}
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {qrStatus?.enabled && !qrStatus.ready ? <Banner tone="info">{qrStatus.message}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                placeholder="Nummer, Kunde oder Auftrag"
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
                  const value = event.target.value as InvoiceStatus | ''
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
            {invoices.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Belege"
                text="Erstellen Sie eine Rechnung oder wandeln Sie einen Auftrag um."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {documentType === 'credit_note' ? 'Neue Gutschrift' : 'Neue Rechnung'}
                  </Button>
                }
              />
            ) : (
              invoices.map((invoice) => (
                <ListRow key={invoice.id} selected={selected?.id === invoice.id} onClick={() => startEdit(invoice)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{invoice.billingName || invoice.customerName}</p>
                    <span className="text-xs text-muted">{invoice.invoiceNumber}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={invoice.status} label={INVOICE_STATUS_LABELS[invoice.status]} />
                    <p className="text-sm text-muted">
                      {INVOICE_DOCUMENT_TYPE_LABELS[invoice.documentType]} · {formatMoney(invoice.grandTotal, invoice.currency)} ·{' '}
                      {formatDateDe(invoice.issueDate)}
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
              title="Kein Beleg ausgewählt"
              text="Wählen Sie links einen Beleg oder legen Sie einen neuen an."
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
                  <span>
                    {selected.invoiceNumber} · {INVOICE_DOCUMENT_TYPE_LABELS[selected.documentType]}
                    {selected.orderNumber ? ` · Auftrag ${selected.orderNumber}` : ''}
                  </span>
                  <StatusBadge status={selected.status} label={INVOICE_STATUS_LABELS[selected.status]} />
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
                <Field label="Rechnungsdatum">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.issueDate}
                    onChange={(event) => updateField('issueDate', event.target.value)}
                  />
                </Field>
                <Field label="Fälligkeitsdatum">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.dueDate}
                    onChange={(event) => updateField('dueDate', event.target.value)}
                  />
                </Field>
              </div>
              <CollapsibleAddressSection
                resetKey={selectedId ?? 'none'}
                customerId={form.customerId}
                address={form}
              >
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Rechnungsadresse</h2>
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
              {selected?.status === 'open' || selected?.status === 'overdue' ? (
                <Field label="Zahlungsdatum">
                  <Input type="date" value={paidDate} onChange={(event) => setPaidDate(event.target.value)} />
                </Field>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {!locked ? (
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" strokeWidth={1.8} />
                    Speichern
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status === 'draft' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void runAction(() => window.openfaktura.invoices.markOpen(selectedId), 'Beleg ist jetzt offen.')
                    }
                  >
                    Als offen markieren
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && (selected?.status === 'open' || selected?.status === 'overdue') ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void runAction(
                        () => window.openfaktura.invoices.markPaid(selectedId, paidDate),
                        'Beleg wurde als bezahlt markiert.'
                      ).then((ok) => {
                        if (ok) {
                          triggerCelebration('burst')
                        }
                      })
                    }
                  >
                    <Check className="h-4 w-4" strokeWidth={1.8} />
                    Bezahlt markieren
                  </Button>
                ) : null}
                {typeof selectedId === 'number' &&
                settings.features.partial_and_credit_notes &&
                selected?.documentType !== 'credit_note' &&
                selected?.status !== 'canceled' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void runAction(
                        () => window.openfaktura.invoices.createCreditNote(selectedId),
                        'Gutschrift wurde als Entwurf erstellt.'
                      )
                    }
                  >
                    Gutschrift / Storno
                  </Button>
                ) : null}
                {typeof selectedId === 'number' ? (
                  <Button type="button" variant="secondary" onClick={() => void exportPdf()}>
                    <FileDown className="h-4 w-4" strokeWidth={1.8} />
                    PDF exportieren
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status === 'draft' ? (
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
