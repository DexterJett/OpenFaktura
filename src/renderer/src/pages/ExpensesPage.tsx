import { useEffect, useMemo, useState } from 'react'
import { FileDown, Plus, Save, Wallet } from 'lucide-react'
import { formatDateDe } from '@shared/domain/dates'
import { emptyExpense } from '@shared/domain/expenses'
import { formatMoney } from '@shared/domain/money'
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  type AppSettings,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
  type ExpensePaymentMethod,
  type ExpenseTotals
} from '@shared/types'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

export function ExpensesPage({ settings }: { settings: AppSettings }) {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [totals, setTotals] = useState<ExpenseTotals>({ count: 0, netAmount: 0, vatAmount: 0, grossAmount: 0 })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ExpenseCategory | ''>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<ExpenseInput>(emptyExpense(settings))
  const [error, setError] = useState('')
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => expenses.find((expense) => expense.id === selectedId) ?? null, [expenses, selectedId])

  async function load(
    search = query,
    categoryFilter = category,
    from = fromDate,
    to = toDate
  ): Promise<void> {
    const listQuery = { query: search, category: categoryFilter, fromDate: from, toDate: to }
    const [rows, nextTotals] = await Promise.all([
      window.openfaktura.expenses.list(listQuery),
      window.openfaktura.expenses.totals(listQuery)
    ])
    setExpenses(rows)
    setTotals(nextTotals)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  function startCreate(): void {
    setSelectedId('new')
    setForm(emptyExpense(settings))
    setError('')
  }

  function startEdit(expense: Expense): void {
    setSelectedId(expense.id)
    setForm({
      expenseDate: expense.expenseDate,
      supplier: expense.supplier,
      category: expense.category,
      description: expense.description,
      netAmount: expense.netAmount,
      vatRate: expense.vatRate,
      currency: expense.currency,
      paymentMethod: expense.paymentMethod,
      notes: expense.notes
    })
    setError('')
  }

  function updateField<K extends keyof ExpenseInput>(key: K, value: ExpenseInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (selectedId === 'new') {
        const created = await window.openfaktura.expenses.create(form)
        startEdit(created)
        toast.success('Ausgabe wurde angelegt.')
      } else if (typeof selectedId === 'number') {
        const updated = await window.openfaktura.expenses.update(selectedId, form)
        startEdit(updated)
        toast.success('Ausgabe wurde gespeichert.')
      }
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (typeof selectedId !== 'number' || !window.confirm('Diese Ausgabe wirklich löschen?')) {
      return
    }
    try {
      await window.openfaktura.expenses.delete(selectedId)
      setSelectedId(null)
      setForm(emptyExpense(settings))
      toast.success('Ausgabe wurde gelöscht.')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function pickReceipt(): Promise<void> {
    if (typeof selectedId !== 'number') {
      setError('Bitte die Ausgabe zuerst speichern.')
      return
    }
    try {
      const updated = await window.openfaktura.expenses.pickReceipt(selectedId)
      if (updated) {
        startEdit(updated)
        toast.success(`Beleg ${updated.receiptFilename} wurde angehängt.`)
        await load()
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function openReceipt(expense: Expense): Promise<void> {
    try {
      await window.openfaktura.expenses.openReceipt(expense.id)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function exportCsv(): Promise<void> {
    try {
      const result = await window.openfaktura.expenses.exportCsv({
        query,
        category,
        fromDate,
        toDate
      })
      if (!result.canceled) {
        toast.success('CSV wurde gespeichert.')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Ausgaben & Belege"
        subtitle="Lieferantenrechnungen und Quittungen lokal erfassen, filtern und als CSV exportieren."
        actions={
          <>
            <Button variant="secondary" onClick={() => void exportCsv()}>
              <FileDown className="h-4 w-4" strokeWidth={1.8} />
              CSV exportieren
            </Button>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              Neue Ausgabe
            </Button>
          </>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <Card>
          <p className="text-sm text-muted">Belege</p>
          <p className="mt-2 text-2xl font-semibold">{totals.count}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Netto</p>
          <p className="mt-2 text-2xl font-semibold">{formatMoney(totals.netAmount, settings.bank.defaultCurrency)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Vorsteuer</p>
          <p className="mt-2 text-2xl font-semibold">{formatMoney(totals.vatAmount, settings.bank.defaultCurrency)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Brutto</p>
          <p className="mt-2 text-2xl font-semibold">{formatMoney(totals.grossAmount, settings.bank.defaultCurrency)}</p>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Suche">
              <Input
                value={query}
                placeholder="Lieferant, Text oder Beleg"
                onChange={(event) => {
                  const value = event.target.value
                  setQuery(value)
                  void load(value, category, fromDate, toDate).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Kategorie">
              <Select
                value={category}
                onChange={(event) => {
                  const value = event.target.value as ExpenseCategory | ''
                  setCategory(value)
                  void load(query, value, fromDate, toDate).catch((err: unknown) => setError(errorMessage(err)))
                }}
              >
                <option value="">Alle</option>
                {EXPENSE_CATEGORIES.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Von">
              <Input
                type="date"
                value={fromDate}
                onChange={(event) => {
                  const value = event.target.value
                  setFromDate(value)
                  void load(query, category, value, toDate).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
            <Field label="Bis">
              <Input
                type="date"
                value={toDate}
                onChange={(event) => {
                  const value = event.target.value
                  setToDate(value)
                  void load(query, category, fromDate, value).catch((err: unknown) => setError(errorMessage(err)))
                }}
              />
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            {expenses.length === 0 ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine Ausgaben"
                text="Erfassen Sie den ersten Beleg oder passen Sie die Filter an."
                action={
                  <Button onClick={startCreate}>
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    Neue Ausgabe
                  </Button>
                }
              />
            ) : (
              expenses.map((expense) => (
                <ListRow key={expense.id} selected={selected?.id === expense.id}>
                  <button className="w-full text-left" onClick={() => startEdit(expense)}>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{expense.supplier}</p>
                      <span className="text-sm">{formatMoney(expense.grossAmount, expense.currency)}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {formatDateDe(expense.expenseDate)} · {expense.category}
                      {expense.description ? ` · ${expense.description}` : ''}
                    </p>
                  </button>
                  {expense.receiptFilename ? (
                    <button
                      className="mt-2 text-xs text-accent underline"
                      onClick={() => void openReceipt(expense)}
                    >
                      Beleg öffnen: {expense.receiptFilename}
                    </button>
                  ) : null}
                </ListRow>
              ))
            )}
          </div>
        </Card>
        <Card>
          {selectedId === null ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" strokeWidth={1.8} />}
              title="Keine Ausgabe ausgewählt"
              text="Wählen Sie links einen Beleg oder legen Sie eine neue Ausgabe an."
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
                <Field label="Datum">
                  <Input
                    type="date"
                    value={form.expenseDate}
                    onChange={(event) => updateField('expenseDate', event.target.value)}
                  />
                </Field>
                <Field label="Lieferant">
                  <Input
                    required
                    value={form.supplier}
                    onChange={(event) => updateField('supplier', event.target.value)}
                  />
                </Field>
                <Field label="Kategorie">
                  <Select
                    value={form.category}
                    onChange={(event) => updateField('category', event.target.value as ExpenseCategory)}
                  >
                    {EXPENSE_CATEGORIES.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Zahlungsart">
                  <Select
                    value={form.paymentMethod}
                    onChange={(event) => updateField('paymentMethod', event.target.value as ExpensePaymentMethod)}
                  >
                    {EXPENSE_PAYMENT_METHODS.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Nettobetrag">
                  <Input
                    type="number"
                    step="0.05"
                    value={form.netAmount}
                    onChange={(event) => updateField('netAmount', Number(event.target.value))}
                  />
                </Field>
                <Field label="MWST-Satz">
                  <Input
                    type="number"
                    step="0.1"
                    disabled={settings.vat.vatMode === 'not_vat_liable'}
                    value={settings.vat.vatMode === 'not_vat_liable' ? 0 : form.vatRate}
                    onChange={(event) => updateField('vatRate', Number(event.target.value))}
                  />
                </Field>
                <Field label="Währung">
                  <Select
                    value={form.currency}
                    onChange={(event) => updateField('currency', event.target.value as ExpenseInput['currency'])}
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
              </div>
              <Field label="Beschreibung">
                <Textarea
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </Field>
              <Field label="Notizen">
                <Textarea value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </Field>
              {selected?.receiptFilename ? (
                <p className="text-sm text-muted">Angehängter Beleg: {selected.receiptFilename}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  Speichern
                </Button>
                {typeof selectedId === 'number' ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => void pickReceipt()}>
                      Beleg anhängen
                    </Button>
                    {selected?.receiptFilename ? (
                      <Button type="button" variant="secondary" onClick={() => void openReceipt(selected)}>
                        Beleg öffnen
                      </Button>
                    ) : null}
                    <Button type="button" variant="danger" onClick={() => void remove()}>
                      Löschen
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
