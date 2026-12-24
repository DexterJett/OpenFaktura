import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { applyCustomerToOrder, emptyOrder } from '@shared/domain/documents'
import { formatDateDe } from '@shared/domain/dates'
import {
  ORDER_STATUS_LABELS,
  type AppSettings,
  type CatalogItem,
  type Customer,
  type Order,
  type OrderInput,
  type OrderStatus
} from '@shared/types'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { Banner, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from '../components/ui'
import { errorMessage } from '../lib/errors'

const STATUS_FILTERS: Array<{ id: OrderStatus | ''; label: string }> = [
  { id: '', label: 'Alle' },
  { id: 'draft', label: 'Entwurf' },
  { id: 'in_progress', label: 'In Arbeit' },
  { id: 'completed', label: 'Abgeschlossen' },
  { id: 'invoiced', label: 'Abgerechnet' }
]

export function OrdersPage({ settings }: { settings: AppSettings }) {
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
  const [notice, setNotice] = useState('')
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
          setNotice(state.notice)
          navigate(location.pathname, { replace: true, state: null })
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyOrder())
    setNotice('')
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
    setNotice('')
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
        setNotice(`Auftrag ${created.orderNumber} wurde angelegt.`)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.orders.update(selectedId, form)
        startEdit(updated)
        setNotice('Auftrag wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diesen Auftrag wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.orders.delete(selectedId)
      setSelectedId(null)
      setForm(emptyOrder())
      setNotice('Auftrag wurde gelöscht.')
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
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: `Rechnung ${invoice.invoiceNumber} wurde als Entwurf erstellt.`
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
          notice: `Teilrechnung ${invoice.invoiceNumber} wurde als Entwurf erstellt.`
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Aufträge"
        subtitle="Einsätze erfassen, Objektadresse übernehmen und mit einem Klick in eine Rechnung umwandeln."
        actions={<Button onClick={startCreate}>Neuer Auftrag</Button>}
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                placeholder="Nummer, Titel, Kunde oder Objekt"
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
                  const value = event.target.value as OrderStatus | ''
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
            {orders.length === 0 ? (
              <EmptyState title="Keine Aufträge" text="Legen Sie den ersten Auftrag an oder passen Sie Suche und Filter an." />
            ) : (
              orders.map((order) => (
                <button
                  key={order.id}
                  className={`w-full rounded-xl border px-3 py-3 text-left transition ${
                    selected?.id === order.id ? 'border-accent bg-accent/5' : 'border-line bg-white hover:bg-paper'
                  }`}
                  onClick={() => startEdit(order)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{order.title}</p>
                    <span className="text-xs text-muted">{order.orderNumber}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {order.customerName} · {ORDER_STATUS_LABELS[order.status]} · {formatDateDe(order.orderDate)}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState title="Kein Auftrag ausgewählt" text="Wählen Sie links einen Auftrag oder legen Sie einen neuen an." />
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
                  {selected.orderNumber} · {ORDER_STATUS_LABELS[selected.status]}
                </p>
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
                    onChange={(event) => updateField('status', event.target.value as OrderStatus)}
                  >
                    {Object.entries(ORDER_STATUS_LABELS)
                      .filter(([value]) => value !== 'invoiced' || form.status === 'invoiced')
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </Select>
                </Field>
                <div className="md:col-span-2">
                  <Field label="Titel">
                    <Input
                      required
                      disabled={locked}
                      value={form.title}
                      onChange={(event) => updateField('title', event.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Auftragsdatum">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.orderDate}
                    onChange={(event) => updateField('orderDate', event.target.value)}
                  />
                </Field>
                <Field label="Geplanter Einsatz">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.plannedServiceDate}
                    onChange={(event) => updateField('plannedServiceDate', event.target.value)}
                  />
                </Field>
              </div>
              <Field label="Beschreibung">
                <Textarea
                  disabled={locked}
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </Field>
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
              <LineItemsEditor
                items={form.items}
                catalog={catalog}
                settings={settings}
                vatMode={settings.vat.vatMode}
                currency={settings.bank.defaultCurrency}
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
                    Speichern
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status !== 'invoiced' && selected?.status !== 'canceled' ? (
                  <Button type="button" variant="secondary" onClick={() => void convertToInvoice()}>
                    In Rechnung umwandeln
                  </Button>
                ) : null}
                {typeof selectedId === 'number' &&
                settings.features.partial_and_credit_notes &&
                selected?.status !== 'canceled' ? (
                  <Button type="button" variant="secondary" onClick={() => void createPartialInvoice()}>
                    Teilrechnung / Akonto
                  </Button>
                ) : null}
                {typeof selectedId === 'number' && selected?.status !== 'invoiced' ? (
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
