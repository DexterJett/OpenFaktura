import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, FileDown, FileText, Plus, Save } from 'lucide-react'
import { applyCustomerToInvoice, emptyInvoice } from '@shared/domain/documents'
import { formatDate, todayIsoDate } from '@shared/domain/dates'
import { formatMoney } from '@shared/domain/money'
import {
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
import { DocumentLanguageSelect } from '../components/DocumentLanguageSelect'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

const STATUS_FILTERS: Array<{ id: InvoiceStatus | ''; labelKey: 'common.all' | 'labels.invoiceStatus.draft' | 'labels.invoiceStatus.open' | 'labels.invoiceStatus.paid' | 'labels.invoiceStatus.overdue' | 'labels.invoiceStatus.canceled' }> = [
  { id: '', labelKey: 'common.all' as const },
  { id: 'draft', labelKey: 'labels.invoiceStatus.draft' as const },
  { id: 'open', labelKey: 'labels.invoiceStatus.open' as const },
  { id: 'paid', labelKey: 'labels.invoiceStatus.paid' as const },
  { id: 'overdue', labelKey: 'labels.invoiceStatus.overdue' as const },
  { id: 'canceled', labelKey: 'labels.invoiceStatus.canceled' as const }
]

export function InvoicesPage({
  settings,
  documentType = ''
}: {
  settings: AppSettings
  documentType?: InvoiceDocumentType | ''
}) {
  const { t, locale } = useI18n()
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
  const title = documentType === 'credit_note' ? t('invoices.creditNotesTitle') : t('invoices.title')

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

  useEffect(() => {
    return window.openfaktura.invoiceImport.onProcessed(() => {
      void load().catch((err: unknown) => setError(errorMessage(err)))
    })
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
      documentLanguage: invoice.documentLanguage,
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
        toast.success(t('invoices.created', { type: t(`labels.invoiceType.${created.documentType}`), number: created.invoiceNumber }))
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.invoices.update(selectedId, form)
        startEdit(updated)
        toast.success(t('invoices.saved'))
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
        toast.success(t('common.pdfSaved', { path: result.filePath ?? '' }))
        triggerCelebration('burst')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm(t('invoices.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.invoices.delete(selectedId)
      setSelectedId(null)
      toast.success(t('invoices.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={t('invoices.subtitle')}
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {documentType === 'credit_note' ? t('invoices.newCreditNote') : t('invoices.newInvoice')}
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {qrStatus?.enabled && !qrStatus.ready ? <Banner tone="info">{qrStatus.message}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('common.search')}>
              <Input
                value={query}
                placeholder={t('invoices.searchPlaceholder')}
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, status).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label={t('common.status')}>
              <Select
                value={status}
                onChange={(event) => {
                  const value = event.target.value as InvoiceStatus | ''
                  setStatus(value)
                  void load(query, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                {STATUS_FILTERS.map((filter) => (
                  <option key={filter.labelKey} value={filter.id}>
                    {t(filter.labelKey)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {invoices.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" strokeWidth={1.8} />}
                title={t('invoices.emptyTitle')}
                text={t('invoices.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {documentType === 'credit_note' ? t('invoices.newCreditNote') : t('invoices.newInvoice')}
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
                    <StatusBadge status={invoice.status} label={t(`labels.invoiceStatus.${invoice.status}`)} />
                    <p className="text-sm text-muted">
                      {t(`labels.invoiceType.${invoice.documentType}`)} · {formatMoney(invoice.grandTotal, invoice.currency)} ·{' '}
                      {formatDate(invoice.issueDate, locale)}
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
              title={t('invoices.noneSelectedTitle')}
              text={t('invoices.noneSelectedText')}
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
                    {selected.invoiceNumber} · {t(`labels.invoiceType.${selected.documentType}`)}
                    {selected.orderNumber ? ` · ${t('invoices.relatedOrder', { number: selected.orderNumber })}` : ''}
                  </span>
                  <StatusBadge status={selected.status} label={t(`labels.invoiceStatus.${selected.status}`)} />
                </div>
              ) : null}
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t('common.customer')}>
                  <Select
                    required
                    disabled={locked}
                    value={form.customerId || ''}
                    onChange={(event) => onCustomerChange(Number(event.target.value))}
                  >
                    <option value="">{t('common.chooseCustomer')}</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.companyName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('common.currency')}>
                  <Select
                    disabled={locked}
                    value={form.currency}
                    onChange={(event) => updateField('currency', event.target.value as CurrencyCode)}
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
                <Field label={t('invoices.issueDate')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.issueDate}
                    onChange={(event) => updateField('issueDate', event.target.value)}
                  />
                </Field>
                <Field label={t('invoices.dueDate')}>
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
                  <h2 className="mb-3 text-sm font-semibold">{t('common.billingAddress')}</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label={t('common.name')}>
                      <Input
                        disabled={locked}
                        value={form.billingName}
                        onChange={(event) => updateField('billingName', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.street')}>
                      <Input
                        disabled={locked}
                        value={form.billingStreet}
                        onChange={(event) => updateField('billingStreet', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.zip')}>
                      <Input
                        disabled={locked}
                        value={form.billingZip}
                        onChange={(event) => updateField('billingZip', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.city')}>
                      <Input
                        disabled={locked}
                        value={form.billingCity}
                        onChange={(event) => updateField('billingCity', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.country')}>
                      <Input
                        disabled={locked}
                        value={form.billingCountry}
                        onChange={(event) => updateField('billingCountry', event.target.value)}
                      />
                    </Field>
                  </div>
                </div>
                <div>
                  <h2 className="mb-3 text-sm font-semibold">{t('common.siteAddress')}</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label={t('common.street')}>
                      <Input
                        disabled={locked}
                        value={form.siteStreet}
                        onChange={(event) => updateField('siteStreet', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.zip')}>
                      <Input
                        disabled={locked}
                        value={form.siteZip}
                        onChange={(event) => updateField('siteZip', event.target.value)}
                      />
                    </Field>
                    <Field label={t('common.city')}>
                      <Input
                        disabled={locked}
                        value={form.siteCity}
                        onChange={(event) => updateField('siteCity', event.target.value)}
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label={t('common.siteNotes')}>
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
              <DocumentLanguageSelect
                disabled={locked}
                value={form.documentLanguage ?? settings.documentLanguage}
                onChange={(value) => updateField('documentLanguage', value || settings.documentLanguage)}
              />
              <Field label={t('common.notes')}>
                <Textarea
                  disabled={locked}
                  value={form.notes}
                  onChange={(event) => updateField('notes', event.target.value)}
                />
              </Field>
              {selected?.status === 'open' || selected?.status === 'overdue' ? (
                <Field label={t('invoices.paidDate')}>
                  <Input type="date" value={paidDate} onChange={(event) => setPaidDate(event.target.value)} />
                </Field>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {!locked ? (
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" strokeWidth={1.8} />
                    {t('common.save')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status === 'draft' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void runAction(() => window.openfaktura.invoices.markOpen(selectedId), t('invoices.markedOpen'))
                    }
                  >
                    {t('invoices.markOpen')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && (selected?.status === 'open' || selected?.status === 'overdue') ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void runAction(
                        () => window.openfaktura.invoices.markPaid(selectedId, paidDate),
                        t('invoices.markedPaid')
                      ).then((ok) => {
                        if (ok) {
                          triggerCelebration('burst')
                        }
                      })
                    }
                  >
                    <Check className="h-4 w-4" strokeWidth={1.8} />
                    {t('invoices.markPaid')}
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
                        t('invoices.creditNoteCreated')
                      )
                    }
                  >
                    {t('invoices.createCreditNote')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' ? (
                  <Button type="button" variant="secondary" onClick={() => void exportPdf()}>
                    <FileDown className="h-4 w-4" strokeWidth={1.8} />
                    {t('common.exportPdf')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status === 'draft' ? (
                  <Button type="button" variant="danger" onClick={() => void remove()}>
                    {t('common.delete')}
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
