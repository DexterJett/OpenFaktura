import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Briefcase, FileOutput, Plus, Save } from 'lucide-react'
import { applyCustomerToOrder, emptyOrder } from '@shared/domain/documents'
import { formatDate } from '@shared/domain/dates'
import {
  type AppSettings,
  type CatalogItem,
  type Customer,
  type Order,
  type OrderInput,
  type OrderStatus
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { triggerCelebration } from '../components/CelebrationEffect'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

const STATUS_FILTERS: Array<{ id: OrderStatus | ''; labelKey: 'common.all' | 'labels.orderStatus.draft' | 'labels.orderStatus.in_progress' | 'labels.orderStatus.completed' | 'labels.orderStatus.invoiced' }> = [
  { id: '', labelKey: 'common.all' as const },
  { id: 'draft', labelKey: 'labels.orderStatus.draft' as const },
  { id: 'in_progress', labelKey: 'labels.orderStatus.in_progress' as const },
  { id: 'completed', labelKey: 'labels.orderStatus.completed' as const },
  { id: 'invoiced', labelKey: 'labels.orderStatus.invoiced' as const }
]

export function OrdersPage({ settings }: { settings: AppSettings }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [orders, setOrders] = useState<Order[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<OrderInput>(emptyOrder())
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => orders.find((order) => order.id === selectedId) ?? null, [orders, selectedId])
  const locked = selected?.status === 'invoiced' || selected?.status === 'canceled'

  async function load(search = query, statusFilter = status): Promise<void> {
    const [orderRows, customerRows, catalogRows] = await Promise.all([
      window.openfaktura.orders.list({ query: search, status: statusFilter }),
      window.openfaktura.customers.list(),
      window.openfaktura.catalog.list()
    ])
    setOrders(orderRows)
    setCustomers(customerRows)
    setCatalog(catalogRows)
  }

  useEffect(() => {
    const state = location.state as { notice?: string } | null
    void load()
      .then(() => {
        if (state?.notice) {
          toast.success(state.notice)
          navigate(location.pathname, { replace: true, state: null })
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyOrder())
    setError('')
  }

  function startEdit(order: Order): void {
    setSelectedId(order.id)
    setForm({
      customerId: order.customerId,
      title: order.title,
      description: order.description,
      orderDate: order.orderDate,
      plannedServiceDate: order.plannedServiceDate,
      status: order.status,
      siteStreet: order.siteStreet,
      siteZip: order.siteZip,
      siteCity: order.siteCity,
      siteNotes: order.siteNotes,
      notes: order.notes,
      items: order.items.map((item) => ({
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

  function updateField<K extends keyof OrderInput>(key: K, value: OrderInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) => (customer ? applyCustomerToOrder(current, customer) : { ...current, customerId }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.orders.create(form)
        startEdit(created)
        toast.success(t('orders.created', { number: created.orderNumber }))
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.orders.update(selectedId, form)
        startEdit(updated)
        toast.success(t('orders.saved'))
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm(t('orders.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.orders.delete(selectedId)
      setSelectedId(null)
      setForm(emptyOrder())
      toast.success(t('orders.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function convertToInvoice(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const invoice = await window.openfaktura.orders.convertToInvoice(selectedId)
      await load()
      triggerCelebration('sparkle')
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: t('orders.invoiceCreated', { number: invoice.invoiceNumber })
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function createPartialInvoice(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const invoice = await window.openfaktura.orders.createPartialInvoice(selectedId)
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: t('orders.partialCreated', { number: invoice.invoiceNumber })
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('orders.title')}
        subtitle={t('orders.subtitle')}
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {t('orders.newOrder')}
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
                placeholder={t('orders.searchPlaceholder')}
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
                  const value = event.target.value as OrderStatus | ''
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
            {orders.length === 0 ? (
              <EmptyState
                icon={<Briefcase className="h-5 w-5" strokeWidth={1.8} />}
                title={t('orders.emptyTitle')}
                text={t('orders.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {t('orders.newOrder')}
                  </Button>
                }
              />
            ) : (
              orders.map((order) => (
                <ListRow key={order.id} selected={selected?.id === order.id} onClick={() => startEdit(order)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{order.title}</p>
                    <span className="text-xs text-muted">{order.orderNumber}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={order.status} label={t(`labels.orderStatus.${order.status}`)} />
                    <p className="text-sm text-muted">
                      {order.customerName} · {formatDate(order.orderDate, locale)}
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
              icon={<Briefcase className="h-5 w-5" strokeWidth={1.8} />}
              title={t('orders.noneSelectedTitle')}
              text={t('orders.noneSelectedText')}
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
                  <span>{selected.orderNumber}</span>
                  <StatusBadge status={selected.status} label={t(`labels.orderStatus.${selected.status}`)} />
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
                    onChange={(event) => updateField('status', event.target.value as OrderStatus)}
                  >
                    {(['draft','in_progress','completed','invoiced','canceled'] as OrderStatus[])
                      .filter((value) => value !== 'invoiced' || form.status === 'invoiced')
                      .map((value) => (
                        <option key={value} value={value}>
                          {t(`labels.orderStatus.${value}`)}
                        </option>
                      ))}
                  </Select>
                </Field>
                <div className="md:col-span-2">
                  <Field label={t('common.title')}>
                    <Input
                      required
                      disabled={locked}
                      value={form.title}
                      onChange={(event) => updateField('title', event.target.value)}
                    />
                  </Field>
                </div>
                <Field label={t('orders.orderDate')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.orderDate}
                    onChange={(event) => updateField('orderDate', event.target.value)}
                  />
                </Field>
                <Field label={t('orders.plannedService')}>
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.plannedServiceDate}
                    onChange={(event) => updateField('plannedServiceDate', event.target.value)}
                  />
                </Field>
              </div>
              <Field label={t('common.description')}>
                <Textarea
                  disabled={locked}
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </Field>
              <CollapsibleAddressSection
                resetKey={selectedId ?? 'none'}
                customerId={form.customerId}
                address={form}
                includeBilling={false}
              >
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
                vatMode={settings.vat.vatMode}
                currency={settings.bank.defaultCurrency}
                disabled={locked}
                onChange={(items) => updateField('items', items)}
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
                {typeof selectedId === 'number' && selected?.status !== 'invoiced' && selected?.status !== 'canceled' ? (
                  <Button type="button" variant="secondary" onClick={() => void convertToInvoice()}>
                    <FileOutput className="h-4 w-4" strokeWidth={1.8} />
                    {t('orders.convertToInvoice')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' &&
                settings.features.partial_and_credit_notes &&
                selected?.status !== 'canceled' ? (
                  <Button type="button" variant="secondary" onClick={() => void createPartialInvoice()}>
                    {t('orders.partialInvoice')}
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status !== 'invoiced' ? (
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
