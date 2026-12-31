import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Save, Users } from 'lucide-react'
import type { Customer, CustomerInput } from '@shared/types'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Textarea } from '../components/ui'
import { DocumentLanguageSelect } from '../components/DocumentLanguageSelect'
import { useToast } from '../components/ToastProvider'
import { emptyCustomer } from '../lib/empty'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

export function CustomersPage() {
  const { t } = useI18n()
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
        toast.success(t('customers.created', { number: created.customerNumber }))
        setSelectedId(created.id)
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.customers.update(selectedId, form)
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = updated
        setForm(input)
        toast.success(t('customers.saved'))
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
    if (!window.confirm(t('customers.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.customers.delete(selectedId)
      setSelectedId(null)
      setForm(emptyCustomer())
      toast.success(t('customers.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        actions={
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.8} />
            {t('customers.newCustomer')}
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <Field label={t('common.search')}>
            <Input
              value={query}
              placeholder={t('customers.searchPlaceholder')}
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
                title={t('customers.emptyTitle')}
                text={t('customers.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {t('customers.newCustomer')}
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
                    {[customer.billingZip, customer.billingCity].filter(Boolean).join(' ') || t('customers.noBillingAddress')}
                    {customer.siteCity ? ` · ${t('customers.objectCity', { city: customer.siteCity })}` : ''}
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
              title={t('customers.noneSelectedTitle')}
              text={t('customers.noneSelectedText')}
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
                <Field label={t('customers.customerNumber')}>
                  <Input
                    value={form.customerNumber}
                    placeholder={t('customers.customerNumberPlaceholder')}
                    onChange={(event) => updateField('customerNumber', event.target.value)}
                  />
                </Field>
                <Field label={t('customers.companyName')}>
                  <Input
                    required
                    value={form.companyName}
                    onChange={(event) => updateField('companyName', event.target.value)}
                  />
                </Field>
                <Field label={t('customers.contactPerson')}>
                  <Input
                    value={form.contactPerson}
                    onChange={(event) => updateField('contactPerson', event.target.value)}
                  />
                </Field>
                <Field label={t('common.email')}>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(event) => updateField('email', event.target.value)}
                  />
                </Field>
                <Field label={t('common.phone')}>
                  <Input value={form.phone} onChange={(event) => updateField('phone', event.target.value)} />
                </Field>
              </div>

              <div>
                <h2 className="mb-3 text-sm font-semibold">{t('common.billingAddress')}</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label={t('common.street')}>
                    <Input
                      value={form.billingStreet}
                      onChange={(event) => updateField('billingStreet', event.target.value)}
                    />
                  </Field>
                  <Field label={t('common.zip')}>
                    <Input
                      value={form.billingZip}
                      onChange={(event) => updateField('billingZip', event.target.value)}
                    />
                  </Field>
                  <Field label={t('common.city')}>
                    <Input
                      value={form.billingCity}
                      onChange={(event) => updateField('billingCity', event.target.value)}
                    />
                  </Field>
                  <Field label={t('common.country')}>
                    <Input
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
                      value={form.siteStreet}
                      onChange={(event) => updateField('siteStreet', event.target.value)}
                    />
                  </Field>
                  <Field label={t('common.zip')}>
                    <Input value={form.siteZip} onChange={(event) => updateField('siteZip', event.target.value)} />
                  </Field>
                  <Field label={t('common.city')}>
                    <Input value={form.siteCity} onChange={(event) => updateField('siteCity', event.target.value)} />
                  </Field>
                  <div className="md:col-span-2">
                    <Field label={t('common.siteNotes')}>
                      <Textarea
                        value={form.siteNotes}
                        onChange={(event) => updateField('siteNotes', event.target.value)}
                      />
                    </Field>
                  </div>
                </div>
              </div>

              <DocumentLanguageSelect
                allowDefault
                value={form.documentLanguage ?? ''}
                onChange={(value) => updateField('documentLanguage', value)}
              />

              <Field label={t('common.notes')}>
                <Textarea value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </Field>

              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  {t('common.save')}
                </Button>
                {typeof selectedId === 'number' ? (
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
