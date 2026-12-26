import { useEffect, useMemo, useState } from 'react'
import { FileDown } from 'lucide-react'
import { formatMoney } from '@shared/domain/money'
import {
  REVENUE_PERIOD_LABELS,
  type AppSettings,
  type RevenueOverview,
  type RevenuePeriodPreset
} from '@shared/types'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Banner, Button, Card, Field, Input, PageHeader, Select } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

export function RevenuePage({ settings }: { settings: AppSettings }) {
  const [preset, setPreset] = useState<RevenuePeriodPreset>('current_month')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [overview, setOverview] = useState<RevenueOverview | null>(null)
  const [error, setError] = useState('')
  const toast = useToast()

  const maxBar = useMemo(() => {
    if (!overview) {
      return 1
    }
    return Math.max(1, ...overview.months.map((row) => Math.max(row.paidRevenue, row.expenses)))
  }, [overview])

  async function load(
    nextPreset = preset,
    nextFrom = fromDate,
    nextTo = toDate
  ): Promise<void> {
    const data = await window.openfaktura.revenue.overview({
      preset: nextPreset,
      fromDate: nextFrom,
      toDate: nextTo
    })
    setOverview(data)
    if (nextPreset !== 'custom') {
      setFromDate(data.fromDate)
      setToDate(data.toDate)
    }
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [settings])

  async function exportCsv(): Promise<void> {
    try {
      const result = await window.openfaktura.revenue.exportCsv({
        preset,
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

  const currency = overview?.currency ?? settings.bank.defaultCurrency

  return (
    <div>
      <PageHeader
        title="Einnahmen-Übersicht"
        subtitle="Bezahlte Einnahmen, offene Forderungen und Ausgaben für den gewählten Zeitraum."
        actions={
          <Button variant="secondary" onClick={() => void exportCsv()}>
            <FileDown className="h-4 w-4" strokeWidth={1.8} />
            CSV exportieren
          </Button>
        }
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Zeitraum">
            <Select
              value={preset}
              onChange={(event) => {
                const value = event.target.value as RevenuePeriodPreset
                setPreset(value)
                void load(value, fromDate, toDate).catch((err: unknown) => setError(errorMessage(err)))
              }}
            >
              {(Object.keys(REVENUE_PERIOD_LABELS) as RevenuePeriodPreset[]).map((key) => (
                <option key={key} value={key}>
                  {REVENUE_PERIOD_LABELS[key]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Von">
            <Input
              type="date"
              value={fromDate}
              disabled={preset !== 'custom'}
              onChange={(event) => {
                const value = event.target.value
                setFromDate(value)
                if (preset === 'custom' && value && toDate) {
                  void load('custom', value, toDate).catch((err: unknown) => setError(errorMessage(err)))
                }
              }}
            />
          </Field>
          <Field label="Bis">
            <Input
              type="date"
              value={toDate}
              disabled={preset !== 'custom'}
              onChange={(event) => {
                const value = event.target.value
                setToDate(value)
                if (preset === 'custom' && fromDate && value) {
                  void load('custom', fromDate, value).catch((err: unknown) => setError(errorMessage(err)))
                }
              }}
            />
          </Field>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        <Card hover>
          <p className="text-sm text-muted">Bezahlte Einnahmen</p>
          <p className="mt-2 text-2xl font-semibold">
            <AnimatedNumber value={overview?.paidRevenue ?? 0} format={(next) => formatMoney(next, currency)} />
          </p>
        </Card>
        <Card hover>
          <p className="text-sm text-muted">Offene Forderungen</p>
          <p className="mt-2 text-2xl font-semibold">
            <AnimatedNumber value={overview?.openReceivables ?? 0} format={(next) => formatMoney(next, currency)} />
          </p>
        </Card>
        <Card hover>
          <p className="text-sm text-muted">Überfällige Forderungen</p>
          <p className="mt-2 text-2xl font-semibold">
            <AnimatedNumber value={overview?.overdueReceivables ?? 0} format={(next) => formatMoney(next, currency)} />
          </p>
        </Card>
        {settings.features.expenses ? (
          <Card hover>
            <p className="text-sm text-muted">Ausgaben</p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber value={overview?.expenses ?? 0} format={(next) => formatMoney(next, currency)} />
            </p>
          </Card>
        ) : null}
        <Card hover>
          <p className="text-sm text-muted">Netto-Überschuss / Saldo</p>
          <p className="mt-2 text-2xl font-semibold">
            <AnimatedNumber value={overview?.netBalance ?? 0} format={(next) => formatMoney(next, currency)} />
          </p>
        </Card>
      </div>
      <Card className="mt-4">
        <h2 className="text-base font-semibold">Monatsübersicht</h2>
        <div className="mt-4 space-y-4">
          {(overview?.months ?? []).map((row) => (
            <div key={row.month}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span>{row.label}</span>
                <span className="text-muted">
                  {formatMoney(row.paidRevenue, currency)}
                  {settings.features.expenses ? ` · Ausgaben ${formatMoney(row.expenses, currency)}` : ''}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-3 rounded-full bg-accent"
                  style={{
                    width: row.paidRevenue > 0 ? `${Math.max(4, (row.paidRevenue / maxBar) * 100)}%` : '0%'
                  }}
                />
              </div>
              {settings.features.expenses ? (
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-3 rounded-full bg-warn/70"
                    style={{
                      width: row.expenses > 0 ? `${Math.max(4, (row.expenses / maxBar) * 100)}%` : '0%'
                    }}
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 font-medium">Monat</th>
                <th className="py-2 font-medium">Einnahmen</th>
                {settings.features.expenses ? <th className="py-2 font-medium">Ausgaben</th> : null}
                <th className="py-2 font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.months ?? []).map((row) => (
                <tr key={row.month} className="border-b border-line/70">
                  <td className="py-2">{row.label}</td>
                  <td className="py-2">{formatMoney(row.paidRevenue, currency)}</td>
                  {settings.features.expenses ? <td className="py-2">{formatMoney(row.expenses, currency)}</td> : null}
                  <td className="py-2">{formatMoney(row.net, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="text-base font-semibold">MWST</h2>
        {overview && !overview.vatLiable ? (
          <p className="mt-3 text-sm text-muted">Nicht MWST-pflichtig</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted">Eingenommene MWST</p>
                <p className="mt-1 text-xl font-semibold">{formatMoney(overview?.collectedVat ?? 0, currency)}</p>
              </div>
              <div>
                <p className="text-sm text-muted">Vorsteuer aus Ausgaben</p>
                <p className="mt-1 text-xl font-semibold">{formatMoney(overview?.inputVat ?? 0, currency)}</p>
              </div>
              <div>
                <p className="text-sm text-muted">MWST-Saldo</p>
                <p className="mt-1 text-xl font-semibold">{formatMoney(overview?.vatPayable ?? 0, currency)}</p>
              </div>
            </div>
            {(overview?.vatByRate.length ?? 0) > 0 ? (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 font-medium">Satz</th>
                    <th className="py-2 font-medium">Eingenommen</th>
                    <th className="py-2 font-medium">Vorsteuer</th>
                  </tr>
                </thead>
                <tbody>
                  {overview?.vatByRate.map((bucket) => (
                    <tr key={bucket.rate} className="border-b border-line/70">
                      <td className="py-2">{bucket.rate.toFixed(1)}%</td>
                      <td className="py-2">{formatMoney(bucket.collectedVat, currency)}</td>
                      <td className="py-2">{formatMoney(bucket.inputVat, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  )
}
