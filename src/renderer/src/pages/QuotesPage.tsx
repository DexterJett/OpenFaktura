import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileDown, FileOutput, FileText, Plus, Save } from 'lucide-react'
import { applyCustomerToQuote, emptyQuote } from '@shared/domain/documents'
import { formatDate } from '@shared/domain/dates'
import { formatMoney } from '@shared/domain/money'
import {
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
import { DocumentLanguageSelect } from '../components/DocumentLanguageSelect'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

const STATUS_FILTERS: Array<{ id: QuoteStatus | ''; labelKey: 'common.all' | 'labels.quoteStatus.draft' | 'labels.quoteStatus.sent' | 'labels.quoteStatus.accepted' | 'labels.quoteStatus.rejected' | 'labels.quoteStatus.expired' }> = [
  { id: '', labelKey: 'common.all' },
  { id: 'draft', labelKey: 'labels.quoteStatus.draft' },
  { id: 'sent', labelKey: 'labels.quoteStatus.sent' },
  { id: 'accepted', labelKey: 'labels.quoteStatus.accepted' },
  { id: 'rejected', labelKey: 'labels.quoteStatus.rejected' },
  { id: 'expired', labelKey: 'labels.quoteStatus.expired' }
]

export function QuotesPage({ settings }: { settings: AppSettings }) {
  const { t, locale } = useI18n()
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
      documentLanguage: quote.documentLanguage,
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
        toast.success(t('quotes.created', { number: created.quoteNumber }))
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.quotes.update(selectedId, form)
        startEdit(updated)
        toast.success(t('quotes.saved'))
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
        state: { notice: t('quotes.orderCreated', { number: order.orderNumber }) }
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
          notice: t('quotes.invoiceCreated', { number: invoice.invoiceNumber })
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
        toast.success(t('common.pdfSaved', { path: result.filePath ?? '' }))
        triggerCelebration('burst')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm(t('quotes.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.quotes.delete(selectedId)
      setSelectedId(null)
      setForm(emptyQuote(settings))
      toast.success(t('quotes.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('quotes.title')}
        subtitle={t('quotes.subtitle')}
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {t('quotes.newQuote')}
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('common.search')}>
              <Input
                value={query}
                placeholder={t('quotes.searchPlaceholder')}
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
                  const value = event.target.value as QuoteStatus | ''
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
            {quotes.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" strokeWidth={1.8} />}
                title={t('quotes.emptyTitle')}
                text={t('quotes.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {t('quotes.newQuote')}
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
                    <StatusBadge status={quote.status} label={t(`labels.quoteStatus.${quote.status}`)} />
                    <p className="text-sm text-muted">
                      {formatMoney(quote.grandTotal, quote.currency)} · {t('quotes.validUntil', { date: formatDate(quote.validUntil, locale) })}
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
              title={t('quotes.noneSelectedTitle')}
              text={t('quotes.noneSelectedText')}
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
                  <StatusBadge status={selected.status} label={t(`labels.quoteStatus.${selected.status}`)} />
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
                <Field label={t('common.status')}>
                  <Select
                    disabled={locked}
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value as QuoteStatus)}
                  >
                    {(['draft','sent','accepted','rejected','expired'] as QuoteStatus[])
                      .filter((value) => value !== 'expired' || form.status === 'expired')
                      .map((value) => (
                        <option key={value} value={value}>
                          {t(`labels.quoteStatus.${value}`)}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label={t('quotes.issueDate')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.issueDate}
                    onChange={(event) => updateField('issueDate', event.target.value)}
                  />
                </Field>
                <Field label={t('quotes.validUntilField')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.validUntil}
                    onChange={(event) => updateField('validUntil', event.target.value)}
                  />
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
              </div>
              <CollapsibleAddressSection
                resetKey={selectedId ?? 'none'}
                customerId={form.customerId}
                address={form}
              >
                <div>
                  <h2 className="mb-3 text-sm font-semibold">{t('quotes.billingAddress')}</h2>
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
              <div className="flex flex-wrap gap-2">
                {!locked ? (
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" strokeWidth={1.8} />
                    {t('common.save')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && !locked && selected?.status !== 'rejected' ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => void convertToOrder()}>
                      {t('quotes.convertToOrder')}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => void convertToInvoice()}>
                      <FileOutput className="h-4 w-4" strokeWidth={1.8} />
                      {t('quotes.convertToInvoice')}
                    </Button>
                  </>
                ) : null}
                {typeof selectedId === 'number' ? (
                  <Button type="button" variant="secondary" onClick={() => void exportPdf()}>
                    <FileDown className="h-4 w-4" strokeWidth={1.8} />
                    {t('common.exportPdf')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && !locked ? (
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
