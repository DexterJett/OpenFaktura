import { useEffect, useMemo, useState } from 'react'
import { ClipboardList, FileDown, Plus, Save } from 'lucide-react'
import { formatDateDe } from '@shared/domain/dates'
import { applyCustomerToWorkReport, emptyWorkReport, emptyWorkReportItem } from '@shared/domain/workReports'
import {
  WORK_REPORT_KIND_LABELS,
  WORK_REPORT_STATUS_LABELS,
  type AppSettings,
  type Customer,
  type Order,
  type WorkReport,
  type WorkReportInput,
  type WorkReportKind,
  type WorkReportStatus
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { QuantityInput } from '../components/QuantityInput'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

export function WorkReportsPage({ settings }: { settings: AppSettings }) {
  const [reports, setReports] = useState<WorkReport[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<WorkReportStatus | ''>('')
  const [documentKind, setDocumentKind] = useState<WorkReportKind | ''>('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<WorkReportInput>(emptyWorkReport())
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => reports.find((report) => report.id === selectedId) ?? null, [reports, selectedId])
  const locked = selected?.status === 'signed'
  const customerOrders = orders.filter((order) => !form.customerId || order.customerId === form.customerId)

  async function load(
    search = query,
    statusFilter = status,
    kindFilter = documentKind
  ): Promise<void> {
    const [reportRows, customerRows, orderRows] = await Promise.all([
      window.openfaktura.workReports.list({ query: search, status: statusFilter, documentKind: kindFilter }),
      window.openfaktura.customers.list(),
      window.openfaktura.orders.list()
    ])
    setReports(reportRows)
    setCustomers(customerRows)
    setOrders(orderRows)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyWorkReport(customers[0] ?? null))
    setError('')
  }

  function startEdit(report: WorkReport): void {
    setSelectedId(report.id)
    setForm({
      documentKind: report.documentKind,
      customerId: report.customerId,
      orderId: report.orderId,
      serviceDate: report.serviceDate,
      billingName: report.billingName,
      billingStreet: report.billingStreet,
      billingZip: report.billingZip,
      billingCity: report.billingCity,
      billingCountry: report.billingCountry,
      siteStreet: report.siteStreet,
      siteZip: report.siteZip,
      siteCity: report.siteCity,
      siteNotes: report.siteNotes,
      title: report.title,
      summary: report.summary,
      notes: report.notes,
      signedByCustomer: report.signedByCustomer,
      signedByStaff: report.signedByStaff,
      status: report.status,
      items: report.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unit: item.unit
      }))
    })
    setError('')
  }

  function updateField<K extends keyof WorkReportInput>(key: K, value: WorkReportInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) =>
      customer ? { ...applyCustomerToWorkReport(current, customer), orderId: null } : { ...current, customerId }
    )
  }

  function onOrderChange(orderId: number | null): void {
    const order = orders.find((entry) => entry.id === orderId)
    setForm((current) => ({
      ...current,
      orderId,
      siteStreet: order?.siteStreet || current.siteStreet,
      siteZip: order?.siteZip || current.siteZip,
      siteCity: order?.siteCity || current.siteCity,
      siteNotes: order?.siteNotes || current.siteNotes,
      title: current.title || order?.title || current.title
    }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.workReports.create(form)
        startEdit(created)
        toast.success(`${WORK_REPORT_KIND_LABELS[created.documentKind]} ${created.reportNumber} wurde angelegt.`)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.workReports.update(selectedId, form)
        startEdit(updated)
        toast.success('Rapport wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diesen Rapport wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.workReports.delete(selectedId)
      setSelectedId(null)
      setForm(emptyWorkReport())
      toast.success('Rapport wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function exportPdf(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const result = await window.openfaktura.workReports.exportPdf(selectedId)
      if (!result.canceled) {
        toast.success('PDF wurde gespeichert.')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function importOrderItems(): Promise<void> {
    if (!form.orderId) {
      setError('Bitte zuerst einen Auftrag wählen.')
      return
    }
    try {
      const items = await window.openfaktura.workReports.importOrderItems(form.orderId)
      updateField('items', items)
      toast.success('Auftragspositionen wurden übernommen.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function importTimeEntries(): Promise<void> {
    if (!form.customerId) {
      setError('Bitte zuerst einen Kunden wählen.')
      return
    }
    try {
      const items = await window.openfaktura.workReports.importTimeEntries(form.orderId, form.customerId)
      updateField('items', items)
      toast.success('Zeiteinträge wurden übernommen.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Arbeitsrapporte / Lieferscheine"
        subtitle="Reinigungsrapporte und Lieferungen erfassen, Positionen übernehmen und als PDF ausgeben."
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            Neuer Rapport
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
                placeholder="Nummer, Titel, Kunde oder Objekt"
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, status, documentKind).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Status">
              <Select
                value={status}
                onChange={(event) => {
                  const value = event.target.value as WorkReportStatus | ''
                  setStatus(value)
                  void load(query, value, documentKind).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="">Alle</option>
                {Object.entries(WORK_REPORT_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Belegart">
              <Select
                value={documentKind}
                onChange={(event) => {
                  const value = event.target.value as WorkReportKind | ''
                  setDocumentKind(value)
                  void load(query, status, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="">Alle</option>
                {Object.entries(WORK_REPORT_KIND_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {reports.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Rapporte"
                text="Legen Sie den ersten Arbeitsrapport oder Lieferschein an."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neuer Rapport
                  </Button>
                }
              />
            ) : (
              reports.map((report) => (
                <ListRow key={report.id} selected={selected?.id === report.id} onClick={() => startEdit(report)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{report.title}</p>
                    <span className="text-xs text-muted">{report.reportNumber}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={report.status} label={WORK_REPORT_STATUS_LABELS[report.status]} />
                    <p className="text-sm text-muted">
                      {report.customerName} · {WORK_REPORT_KIND_LABELS[report.documentKind]} · {formatDateDe(report.serviceDate)}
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
              icon={<ClipboardList className="h-5 w-5" strokeWidth={1.8} />}
              title="Kein Rapport ausgewählt"
              text="Wählen Sie links einen Rapport oder legen Sie einen neuen an."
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
                  {selected.reportNumber} · {WORK_REPORT_STATUS_LABELS[selected.status]}
                </p>
              ) : null}
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Belegart">
                  <Select
                    disabled={locked}
                    value={form.documentKind}
                    onChange={(event) => updateField('documentKind', event.target.value as WorkReportKind)}
                  >
                    {Object.entries(WORK_REPORT_KIND_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Status">
                  <Select
                    disabled={locked}
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value as WorkReportStatus)}
                  >
                    {Object.entries(WORK_REPORT_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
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
                <Field label="Auftrag">
                  <Select
                    disabled={locked}
                    value={form.orderId ?? ''}
                    onChange={(event) => onOrderChange(event.target.value ? Number(event.target.value) : null)}
                  >
                    <option value="">Kein Auftrag</option>
                    {customerOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.orderNumber} · {order.title}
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
                <Field label="Einsatz- / Lieferdatum">
                  <Input
                    type="date"
                    disabled={locked}
                    value={form.serviceDate}
                    onChange={(event) => updateField('serviceDate', event.target.value)}
                  />
                </Field>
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
              <Field label="Zusammenfassung">
                <Textarea
                  disabled={locked}
                  value={form.summary}
                  onChange={(event) => updateField('summary', event.target.value)}
                />
              </Field>
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Positionen</h2>
                  {!locked ? (
                    <div className="flex flex-wrap gap-2">
                      {settings.features.time_tracking ? (
                        <Button type="button" variant="secondary" onClick={() => void importTimeEntries()}>
                          Zeiten übernehmen
                        </Button>
                      ) : null}
                      <Button type="button" variant="secondary" onClick={() => void importOrderItems()}>
                        Auftragspositionen übernehmen
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="space-y-2">
                  {form.items.map((item, index) => (
                    <div key={index} className="grid gap-2 md:grid-cols-[minmax(0,1fr)_150px_90px_auto]">
                      <Input
                        disabled={locked}
                        placeholder="Arbeit oder Material"
                        value={item.description}
                        onChange={(event) => {
                          const items = form.items.map((entry, itemIndex) =>
                            itemIndex === index ? { ...entry, description: event.target.value } : entry
                          )
                          updateField('items', items)
                        }}
                      />
                      <QuantityInput
                        decimalStep="0.25"
                        disabled={locked}
                        quantity={item.quantity}
                        unit={item.unit}
                        onChange={(quantity) => {
                          const items = form.items.map((entry, itemIndex) =>
                            itemIndex === index ? { ...entry, quantity } : entry
                          )
                          updateField('items', items)
                        }}
                      />
                      <Input
                        disabled={locked}
                        value={item.unit}
                        onChange={(event) => {
                          const items = form.items.map((entry, itemIndex) =>
                            itemIndex === index ? { ...entry, unit: event.target.value } : entry
                          )
                          updateField('items', items)
                        }}
                      />
                      {!locked ? (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => updateField('items', form.items.filter((_, itemIndex) => itemIndex !== index))}
                        >
                          Entfernen
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
                {!locked ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-3"
                    onClick={() => updateField('items', [...form.items, emptyWorkReportItem()])}
                  >
                    Position hinzufügen
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Unterschrift Kunde">
                  <Input
                    disabled={locked}
                    value={form.signedByCustomer}
                    onChange={(event) => updateField('signedByCustomer', event.target.value)}
                  />
                </Field>
                <Field label="Unterschrift Ausführender">
                  <Input
                    disabled={locked}
                    value={form.signedByStaff}
                    onChange={(event) => updateField('signedByStaff', event.target.value)}
                  />
                </Field>
              </div>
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
