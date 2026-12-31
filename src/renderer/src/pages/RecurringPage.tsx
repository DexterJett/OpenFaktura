import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Repeat, Save } from 'lucide-react'
import { applyCustomerToRecurring, emptyRecurringTemplate } from '@shared/domain/documents'
import { formatDate, todayIsoDate } from '@shared/domain/dates'
import { isRecurringDue } from '@shared/domain/recurring'
import {
  type AppSettings,
  type CatalogItem,
  type CurrencyCode,
  type Customer,
  type RecurringInterval,
  type RecurringTemplate,
  type RecurringTemplateInput
} from '@shared/types'
import { CollapsibleAddressSection } from '../components/CollapsibleAddressSection'
import { LineItemsEditor } from '../components/LineItemsEditor'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

export function RecurringPage({ settings }: { settings: AppSettings }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<RecurringTemplate[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'paused'>('all')
  const [dueCount, setDueCount] = useState(0)
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<RecurringTemplateInput>(emptyRecurringTemplate(settings))
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(
    () => templates.find((template) => template.id === selectedId) ?? null,
    [templates, selectedId]
  )

  async function load(search = query, filter = activeFilter): Promise<void> {
    const [rows, customerRows, catalogRows, due] = await Promise.all([
      window.openfaktura.recurring.list({
        query: search,
        active: filter === 'all' ? '' : filter === 'active'
      }),
      window.openfaktura.customers.list(),
      window.openfaktura.catalog.list(),
      window.openfaktura.recurring.dueCount()
    ])
    setTemplates(rows)
    setCustomers(customerRows)
    setCatalog(catalogRows)
    setDueCount(due)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyRecurringTemplate(settings))
    setError('')
  }

  function startEdit(template: RecurringTemplate): void {
    setSelectedId(template.id)
    setForm({
      title: template.title,
      customerId: template.customerId,
      siteStreet: template.siteStreet,
      siteZip: template.siteZip,
      siteCity: template.siteCity,
      siteNotes: template.siteNotes,
      interval: template.interval,
      startDate: template.startDate,
      nextRunDate: template.nextRunDate,
      endDate: template.endDate,
      active: template.active,
      autoMarkOpen: template.autoMarkOpen,
      currency: template.currency,
      notes: template.notes,
      items: template.items.map((item) => ({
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

  function updateField<K extends keyof RecurringTemplateInput>(key: K, value: RecurringTemplateInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function onCustomerChange(customerId: number): void {
    const customer = customers.find((entry) => entry.id === customerId)
    setForm((current) => (customer ? applyCustomerToRecurring(current, customer) : { ...current, customerId }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.recurring.create(form)
        startEdit(created)
        toast.success(t('recurring.created', { title: created.title }))
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.recurring.update(selectedId, form)
        startEdit(updated)
        toast.success(t('recurring.saved'))
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function generateOne(): Promise<void> {
    if (typeof selectedId !== 'number') {
      return
    }
    try {
      const invoice = await window.openfaktura.recurring.generateOne(selectedId)
      await load()
      navigate('/rechnungen', {
        state: {
          invoiceId: invoice.id,
          notice: t('recurring.invoiceCreated', { number: invoice.invoiceNumber })
        }
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function generateDue(): Promise<void> {
    try {
      const result = await window.openfaktura.recurring.generateDue()
      await load()
      toast.success(
        result.generatedCount === 0
          ? t('recurring.noneDue')
          : result.generatedCount === 1
            ? t('recurring.generated_one', { count: result.generatedCount })
            : t('recurring.generated_other', { count: result.generatedCount })
      )
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function toggleActive(): Promise<void> {
    if (typeof selectedId !== 'number' || !selected) {
      return
    }
    try {
      const updated = await window.openfaktura.recurring.setActive(selectedId, !selected.active)
      startEdit(updated)
      toast.success(updated.active ? t('recurring.reactivated') : t('recurring.pausedToast'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm(t('recurring.confirmDelete'))) {
      return
    }
    try {
      await window.openfaktura.recurring.delete(selectedId)
      setSelectedId(null)
      setForm(emptyRecurringTemplate(settings))
      toast.success(t('recurring.deleted'))
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('recurring.title')}
        subtitle={t('recurring.subtitle')}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void generateDue()}>
              {t('recurring.billDueNow')}
            </Button>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              {t('recurring.newTemplate')}
            </Button>
          </div>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {dueCount > 0 ? (
        <Banner tone="info">
          {dueCount === 1 ? t('recurring.dueBanner_one', { count: dueCount }) : t('recurring.dueBanner_other', { count: dueCount })}
        </Banner>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('common.search')}>
              <Input
                value={query}
                placeholder={t('recurring.searchPlaceholder')}
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, activeFilter).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label={t('common.status')}>
              <Select
                value={activeFilter}
                onChange={(event) => {
                  const value = event.target.value as 'all' | 'active' | 'paused'
                  setActiveFilter(value)
                  void load(query, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="all">{t('common.all')}</option>
                <option value="active">{t('recurring.active')}</option>
                <option value="paused">{t('recurring.paused')}</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {templates.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-5 w-5" strokeWidth={1.8} />}
                title={t('recurring.emptyTitle')}
                text={t('recurring.emptyText')}
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    {t('recurring.newTemplate')}
                  </Button>
                }
              />
            ) : (
              templates.map((template) => {
                const due = isRecurringDue(template, todayIsoDate())
                return (
                  <ListRow key={template.id} selected={selected?.id === template.id} onClick={() => startEdit(template)}>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{template.title}</p>
                      <StatusBadge status={template.active ? 'active' : 'paused'} label={template.active ? t('recurring.active') : t('recurring.paused')} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {template.customerName} · {t(`labels.recurringInterval.${template.interval}`)} · {t('recurring.nextInvoice', { date: formatDate(template.nextRunDate, locale) })}
                      {due ? t('recurring.dueSuffix') : ''}
                    </p>
                  </ListRow>
                )
              })
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Repeat className="h-5 w-5" strokeWidth={1.8} />}
              title={t('recurring.noneSelectedTitle')}
              text={t('recurring.noneSelectedText')}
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
                <div className="md:col-span-2">
                  <Field label={t('common.title')}>
                    <Input
                      required
                      value={form.title}
                      onChange={(event) => updateField('title', event.target.value)}
                    />
                  </Field>
                </div>
                <Field label={t('common.customer')}>
                  <Select
                    required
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
                <Field label={t('recurring.interval')}>
                  <Select
                    value={form.interval}
                    onChange={(event) => updateField('interval', event.target.value as RecurringInterval)}
                  >
                    {(['weekly','biweekly','monthly','quarterly','yearly'] as RecurringInterval[]).map((value) => (
                      <option key={value} value={value}>
                        {t(`labels.recurringInterval.${value}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('recurring.startDate')}>
                  <Input
                    type="date"
                    value={form.startDate}
                    onChange={(event) => updateField('startDate', event.target.value)}
                  />
                </Field>
                <Field label={t('recurring.nextRunDate')}>
                  <Input
                    type="date"
                    value={form.nextRunDate}
                    onChange={(event) => updateField('nextRunDate', event.target.value)}
                  />
                </Field>
                <Field label={t('recurring.endDateOptional')}>
                  <Input
                    type="date"
                    value={form.endDate}
                    onChange={(event) => updateField('endDate', event.target.value)}
                  />
                </Field>
                <Field label={t('common.currency')}>
                  <Select
                    value={form.currency}
                    onChange={(event) => updateField('currency', event.target.value as CurrencyCode)}
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) => updateField('active', event.target.checked)}
                  />
                  {t('recurring.active')}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.autoMarkOpen}
                    onChange={(event) => updateField('autoMarkOpen', event.target.checked)}
                  />
                  {t('recurring.autoMarkOpen')}
                </label>
              </div>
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
                      <Input value={form.siteStreet} onChange={(event) => updateField('siteStreet', event.target.value)} />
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
              </CollapsibleAddressSection>
              <LineItemsEditor
                items={form.items}
                catalog={catalog}
                settings={settings}
                vatMode={settings.vat.vatMode}
                currency={form.currency}
                onChange={(items) => updateField('items', items)}
              />
              <Field label={t('common.notes')}>
                <Textarea value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  {t('common.save')}
                </Button>
                {typeof selectedId === 'number' ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => void generateOne()}>
                      {t('recurring.generateNow')}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => void toggleActive()}>
                      {selected?.active ? t('recurring.pause') : t('recurring.activate')}
                    </Button>
                    <Button type="button" variant="danger" onClick={() => void remove()}>
                      {t('common.delete')}
                    </Button>
                  </>
                ) : null}
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
