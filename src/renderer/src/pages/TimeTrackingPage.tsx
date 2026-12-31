import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock3, Plus, Save } from 'lucide-react'
import { formatDate } from '@shared/domain/dates'
import { formatMoney } from '@shared/domain/money'
import { formatQuantity } from '@shared/domain/quantity'
import { emptyTimeEntry, timeEntryNetAmount } from '@shared/domain/timeTracking'
import {
  type AppSettings,
  type Customer,
  type Invoice,
  type Order,
  type TimeBillingStatus,
  type TimeEntry,
  type TimeEntryInput
} from '@shared/types'
import { QuantityInput } from '../components/QuantityInput'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

const BILLING_FILTERS: Array<{ id: TimeBillingStatus | ''; labelKey: 'common.all' | 'labels.timeBilling.unbilled' | 'labels.timeBilling.billed' }> = [
  { id: '', labelKey: 'common.all' as const },
  { id: 'unbilled', labelKey: 'labels.timeBilling.unbilled' as const },
  { id: 'billed', labelKey: 'labels.timeBilling.billed' as const }
]

export function TimeTrackingPage({ settings }: { settings: AppSettings }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [entries, setEntries] = useState<TimeEntry[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [draftInvoices, setDraftInvoices] = useState<Invoice[]>([])
  const [query, setQuery] = useState('')
  const [customerId, setCustomerId] = useState<number | ''>('')
  const [orderId, setOrderId] = useState<number | ''>('')
  const [billingStatus, setBillingStatus] = useState<TimeBillingStatus | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<TimeEntryInput>(emptyTimeEntry(settings))
  const [checkedIds, setCheckedIds] = useState<number[]>([])
  const [appendInvoiceId, setAppendInvoiceId] = useState<number | ''>('')
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => entries.find((entry) => entry.id === selectedId) ?? null, [entries, selectedId])
  const locked = Boolean(selected?.billedInvoiceId)
  const customerOrders = orders.filter((order) => !form.customerId || order.customerId === form.customerId)
  const filterOrders = orders.filter((order) => !customerId || order.customerId === customerId)
  const billableEntries = entries.filter((entry) => entry.billable && !entry.billedInvoiceId)

  async function load(
    search = query,
    customerFilter = customerId,
    orderFilter = orderId,
    billingFilter = billingStatus
  ): Promise<void> {
    const [entryRows, customerRows, orderRows, invoiceRows] = await Promise.all([
      window.openfaktura.timeEntries.list({
        query: search,
        customerId: customerFilter,
        orderId: orderFilter,
        billingStatus: billingFilter
      }),
      window.openfaktura.customers.list(),
      window.openfaktura.orders.list(),
      window.openfaktura.invoices.list({ status: 'draft' })
    ])
    setEntries(entryRows)
    setCustomers(customerRows)
    setOrders(orderRows)
    setDraftInvoices(invoiceRows.filter((invoice) => invoice.documentType !== 'credit_note'))
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyTimeEntry(settings, customers[0] ?? null))
    setError('')
  }

  function startEdit(entry: TimeEntry): void {
    setSelectedId(entry.id)
    setForm({
      customerId: entry.customerId,
      orderId: entry.orderId,
      workDate: entry.workDate,
      startTime: entry.startTime,
      endTime: entry.endTime,
      durationHours: entry.durationHours,
      hourlyRate: entry.hourlyRate,
      vatRate: entry.vatRate,
      description: entry.description,
      billable: entry.billable,
      notes: entry.notes
    })
    setError('')
  }

  function updateField<K extends keyof TimeEntryInput>(key: K, value: TimeEntryInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.timeEntries.create(form)
        startEdit(created)
        toast.success(t('time.created'))
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.timeEntries.update(selectedId, form)
        startEdit(updated)
        toast.success(t('time.saved'))
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm(t('time.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.timeEntries.delete(selectedId)
      setSelectedId(null)
      setForm(emptyTimeEntry(settings))
      toast.success(t('time.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function toggleChecked(id: number): void {
    setCheckedIds((current) => (current.includes(id) ? current.filter((entryId) => entryId !== id) : [...current, id]))
  }

  async function billSelected(invoiceId?: number | null): Promise<void> {
    try {
      const invoice = await window.openfaktura.timeEntries.bill({
        entryIds: checkedIds,
        invoiceId: invoiceId ?? null
      })
      setCheckedIds([])
      await load()
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: t('time.invoiceCreated', { number: invoice.invoiceNumber })
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('time.title')}
        subtitle={t('time.subtitle')}
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {t('time.newEntry')}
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
                placeholder={t('time.searchPlaceholder')}
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, customerId, orderId, billingStatus).catch((err: unknown) =>
                    setError(errorMessage(err))
                  )
                }}
              />
            </Field>
            <Field label={t('time.billing')}>
              <Select
                value={billingStatus}
                onChange={(event) => {
                  const value = event.target.value as TimeBillingStatus | ''
                  setBillingStatus(value)
                  void load(query, customerId, orderId, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                {BILLING_FILTERS.map((filter) => (
                  <option key={filter.labelKey} value={filter.id}>
                    {t(filter.labelKey)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.customer')}>
              <Select
                value={customerId}
                onChange={(event) => {
                  const value = event.target.value ? Number(event.target.value) : ''
                  setCustomerId(value)
                  setOrderId('')
                  void load(query, value, '', billingStatus).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="">{t('time.allCustomers')}</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.companyName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('pdf.order')}>
              <Select
                value={orderId}
                onChange={(event) => {
                  const value = event.target.value ? Number(event.target.value) : ''
                  setOrderId(value)
                  void load(query, customerId, value, billingStatus).catch((err: unknown) =>
                    setError(errorMessage(err))
                  )
                }}
              >
                <option value="">{t('time.allOrders')}</option>
                {filterOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.orderNumber} · {order.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {entries.length === 0 ? (
              <EmptyState
                icon={<Clock3 className="h-5 w-5" strokeWidth={1.8} />}
                title={t('time.emptyTitle')}
                text={t('time.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {t('time.newEntry')}
                  </Button>
                }
              />
            ) : (
              entries.map((entry) => (
                <ListRow key={entry.id} selected={selected?.id === entry.id}>
                  <div className="flex items-start gap-3">
                    {entry.billable && !entry.billedInvoiceId ? (
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checkedIds.includes(entry.id)}
                        onChange={() => toggleChecked(entry.id)}
                      />
                    ) : (
                      <span className="mt-1 w-4" />
                    )}
                    <button className="min-w-0 flex-1 text-left" onClick={() => startEdit(entry)}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium">{entry.description}</p>
                        <span className="text-xs text-muted">{formatDate(entry.workDate, locale)}</span>
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {entry.customerName}
                        {entry.orderNumber ? ` · ${entry.orderNumber}` : ''} · {t('time.hoursUnit', { quantity: formatQuantity(entry.durationHours, 'Std.') })} ·{' '}
                        {formatMoney(timeEntryNetAmount(entry), settings.bank.defaultCurrency)}
                        {entry.billedInvoiceNumber ? ` · ${entry.billedInvoiceNumber}` : entry.billable ? ` · ${t('time.open')}` : ` · ${t('time.notBillable')}`}
                      </p>
                    </button>
                  </div>
                  <div className="mt-2 pl-7">
                    <StatusBadge
                      status={entry.billedInvoiceId ? 'billed' : 'unbilled'}
                      label={entry.billedInvoiceId ? t('time.billed') : t('labels.invoiceStatus.open')}
                    />
                  </div>
                </ListRow>
              ))
            )}
          </div>
          {billableEntries.length > 0 ? (
            <div className="mt-4 space-y-3 rounded-xl border border-line bg-paper p-3">
              <p className="text-sm font-medium">{t('time.oneClick')}</p>
              <p className="text-xs text-muted">
                {t('time.selectedOpen', { count: checkedIds.length })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={checkedIds.length === 0} onClick={() => void billSelected()}>
                  {t('time.newInvoice')}
                </Button>
                <Select
                  value={appendInvoiceId}
                  onChange={(event) => setAppendInvoiceId(event.target.value ? Number(event.target.value) : '')}
                >
                  <option value="">{t('time.chooseDraft')}</option>
                  {draftInvoices.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} · {invoice.customerName}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={checkedIds.length === 0 || !appendInvoiceId}
                  onClick={() => void billSelected(Number(appendInvoiceId))}
                >
                  {t('time.appendToDraft')}
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Clock3 className="h-5 w-5" strokeWidth={1.8} />}
              title={t('time.noneSelectedTitle')}
              text={t('time.noneSelectedText')}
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
                <p className="text-sm text-muted">
                  {formatDate(selected.workDate, locale)}
                  {selected.billedInvoiceNumber ? ` · ${t('time.billedWith', { number: selected.billedInvoiceNumber })}` : ''}
                </p>
              ) : null}
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t('common.customer')}>
                  <Select
                    required
                    disabled={locked}
                    value={form.customerId || ''}
                    onChange={(event) => {
                      const nextCustomerId = Number(event.target.value)
                      setForm((current) => ({ ...current, customerId: nextCustomerId, orderId: null }))
                    }}
                  >
                    <option value="">{t('common.chooseCustomer')}</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.companyName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('pdf.order')}>
                  <Select
                    disabled={locked}
                    value={form.orderId ?? ''}
                    onChange={(event) => updateField('orderId', event.target.value ? Number(event.target.value) : null)}
                  >
                    <option value="">{t('time.noOrder')}</option>
                    {customerOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.orderNumber} · {order.title}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('common.date')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.workDate}
                    onChange={(event) => updateField('workDate', event.target.value)}
                  />
                </Field>
                <Field label={t('time.duration')}>
                  <QuantityInput
                    disabled={locked}
                    quantity={form.durationHours}
                    unit="Std."
                    onChange={(quantity) => updateField('durationHours', quantity)}
                  />
                </Field>
                <Field label={t('time.startTime')}>
                  <Input
                    type="time"
                    disabled={locked}
                    value={form.startTime}
                    onChange={(event) => updateField('startTime', event.target.value)}
                  />
                </Field>
                <Field label={t('time.endTime')}>
                  <Input
                    type="time"
                    disabled={locked}
                    value={form.endTime}
                    onChange={(event) => updateField('endTime', event.target.value)}
                  />
                </Field>
                <Field label={t('time.hourlyRate')}>
                  <Input
                    type="number"
                    step="0.05"
                    disabled={locked}
                    value={form.hourlyRate}
                    onChange={(event) => updateField('hourlyRate', Number(event.target.value))}
                  />
                </Field>
                <Field label={t('common.vatRate')}>
                  <Input
                    type="number"
                    step="0.1"
                    disabled={locked || settings.vat.vatMode === 'not_vat_liable'}
                    value={settings.vat.vatMode === 'not_vat_liable' ? 0 : form.vatRate}
                    onChange={(event) => updateField('vatRate', Number(event.target.value))}
                  />
                </Field>
              </div>
              <Field label={t('common.description')}>
                <Textarea
                  required
                  disabled={locked}
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={form.billable}
                  onChange={(event) => updateField('billable', event.target.checked)}
                />
                {t('time.billable')}
              </label>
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
