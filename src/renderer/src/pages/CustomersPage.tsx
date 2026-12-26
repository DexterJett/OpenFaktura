import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Save, Users } from 'lucide-react'
import type { Customer, CustomerInput } from '@shared/types'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { emptyCustomer } from '../lib/empty'
import { errorMessage } from '../lib/errors'

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<CustomerInput>(emptyCustomer())
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  const selected = useMemo(
    () => customers.find((customer) => customer.id === selectedId) ?? null,
    [customers, selectedId]
  )

  async function load(search = query): Promise<void> {
    const rows = await window.openfaktura.customers.list(search)
    setCustomers(rows)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyCustomer())
    setError('')
  }

  function startEdit(customer: Customer): void {
    setSelectedId(customer.id)
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = customer
    setForm(input)
    setError('')
  }

  function updateField<K extends keyof CustomerInput>(key: K, value: CustomerInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(): Promise<void> {
    if (savingRef.current) {
      return
    }
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.customers.create(form)
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = created
        setForm(input)
        toast.success(`Kunde ${created.customerNumber} wurde angelegt.`)
        setSelectedId(created.id)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.customers.update(selectedId, form)
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = updated
        setForm(input)
        toast.success('Kunde wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    if (!window.confirm('Diesen Kunden wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.customers.delete(selectedId)
      setSelectedId(null)
      setForm(emptyCustomer())
      toast.success('Kunde wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Kundenstamm"
        subtitle="Rechnungsadresse und separate Einsatz- bzw. Objektadresse für Reinigungsaufträge."
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            Neuer Kunde
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <Field label="Suche">
            <Input
              value={query}
              placeholder="Name, Nummer, Ort oder Objekt"
              onChange={(event) => {
                const value = event.target.value
                setQuery(value)
                void load(value).catch((err: unknown) => setError(errorMessage(err)))
              }}
            />
          </Field>
          <div className="mt-4 space-y-2">
            {customers.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Kunden"
                text="Legen Sie den ersten Kunden an oder passen Sie die Suche an."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neuer Kunde
                  </Button>
                }
              />
            ) : (
              customers.map((customer) => (
                <ListRow key={customer.id} selected={selected?.id === customer.id} onClick={() => startEdit(customer)}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{customer.companyName}</p>
                    <span className="text-xs text-muted">{customer.customerNumber}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {[customer.billingZip, customer.billingCity].filter(Boolean).join(' ') || 'Keine Rechnungsadresse'}
                    {customer.siteCity ? ` · Objekt: ${customer.siteCity}` : ''}
                  </p>
                </ListRow>
              ))
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Users className="h-5 w-5" strokeWidth={1.8} />}
              title="Kein Kunde ausgewählt"
              text="Wählen Sie links einen Kunden oder legen Sie einen neuen an."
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
                <Field label="Kundennummer">
                  <Input
                    value={form.customerNumber}
                    placeholder="Automatisch aus Nummernkreis"
                    onChange={(event) => updateField('customerNumber', event.target.value)}
                  />
                </Field>
                <Field label="Firma / Name">
                  <Input
                    required
                    value={form.companyName}
                    onChange={(event) => updateField('companyName', event.target.value)}
                  />
                </Field>
                <Field label="Ansprechperson">
                  <Input
                    value={form.contactPerson}
                    onChange={(event) => updateField('contactPerson', event.target.value)}
                  />
                </Field>
                <Field label="E-Mail">
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(event) => updateField('email', event.target.value)}
                  />
                </Field>
                <Field label="Telefon">
                  <Input value={form.phone} onChange={(event) => updateField('phone', event.target.value)} />
                </Field>
              </div>

              <div>
                <h2 className="mb-3 text-sm font-semibold">Rechnungsadresse</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Strasse">
                    <Input
                      value={form.billingStreet}
                      onChange={(event) => updateField('billingStreet', event.target.value)}
                    />
                  </Field>
                  <Field label="PLZ">
                    <Input
                      value={form.billingZip}
                      onChange={(event) => updateField('billingZip', event.target.value)}
                    />
                  </Field>
                  <Field label="Ort">
                    <Input
                      value={form.billingCity}
                      onChange={(event) => updateField('billingCity', event.target.value)}
                    />
                  </Field>
                  <Field label="Land">
                    <Input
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
                      value={form.siteStreet}
                      onChange={(event) => updateField('siteStreet', event.target.value)}
                    />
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

              <Field label="Notizen">
                <Textarea value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </Field>

              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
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
