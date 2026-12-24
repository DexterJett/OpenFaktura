import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatMoney } from '@shared/domain/money'
import type { AppSettings, DashboardStats } from '@shared/types'
import { Banner, Card, PageHeader } from '../components/ui'
import { errorMessage } from '../lib/errors'

export function DashboardPage({ settings }: { settings: AppSettings }) {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void window.openfaktura.dashboard
      .stats()
      .then(setStats)
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [settings])

  const cards = [
    { label: 'Kunden', value: stats?.customerCount ?? '–', to: '/kunden' },
    ...(settings.features.quotes
      ? [{ label: 'Angebote', value: stats?.quoteCount ?? '–', to: '/angebote' }]
      : []),
    { label: 'Aufträge', value: stats?.orderCount ?? '–', to: '/auftraege' },
    { label: 'Offene Rechnungen', value: stats?.openInvoiceCount ?? '–', to: '/rechnungen' },
    { label: 'Überfällige Rechnungen', value: stats?.overdueInvoiceCount ?? '–', to: '/rechnungen' },
    {
      label: 'Bezahlter Umsatz',
      value: stats ? formatMoney(stats.paidRevenue, stats.paidRevenueCurrency) : '–',
      to: '/rechnungen'
    },
    { label: 'Katalog-Einträge', value: stats?.catalogCount ?? '–', to: '/katalog' },
    ...(settings.features.recurring_invoices
      ? [{ label: 'Fällige Vorlagen', value: stats?.dueRecurringCount ?? '–', to: '/wiederkehrend' }]
      : []),
    ...(settings.features.dunning
      ? [{ label: 'Mahnungen fällig', value: stats?.dunningNeededCount ?? '–', to: '/mahnwesen' }]
      : []),
    ...(settings.features.time_tracking
      ? [{ label: 'Offene Stunden', value: stats?.unbilledTimeCount ?? '–', to: '/zeiterfassung' }]
      : []),
    ...(settings.features.work_reports
      ? [{ label: 'Arbeitsrapporte', value: stats?.workReportCount ?? '–', to: '/rapporte' }]
      : []),
    ...(settings.features.expenses
      ? [{ label: 'Ausgaben', value: stats?.expenseCount ?? '–', to: '/ausgaben' }]
      : []),
    ...(settings.features.revenue_overview
      ? [
          {
            label: 'Einnahmen-Übersicht',
            value: stats ? formatMoney(stats.paidRevenue, stats.paidRevenueCurrency) : '–',
            to: '/einnahmen'
          }
        ]
      : [])
  ]

  return (
    <div>
      <PageHeader
        title="Übersicht"
        subtitle="Aktueller Stand von Kunden, Aufträgen, offenen und überfälligen Rechnungen sowie bezahltem Umsatz."
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {settings.features.recurring_invoices && (stats?.dueRecurringCount ?? 0) > 0 ? (
        <Banner tone="info">
          {stats?.dueRecurringCount} wiederkehrende Vorlage
          {(stats?.dueRecurringCount ?? 0) === 1 ? ' ist' : 'n sind'} fällig.{' '}
          <Link className="underline" to="/wiederkehrend">
            Jetzt abrechnen
          </Link>
        </Banner>
      ) : null}
      {settings.features.dunning && (stats?.dunningNeededCount ?? 0) > 0 ? (
        <Banner tone="info">
          {stats?.dunningNeededCount} überfällige Rechnung
          {(stats?.dunningNeededCount ?? 0) === 1 ? '' : 'en'} brauchen eine Mahnung.{' '}
          <Link className="underline" to="/mahnwesen">
            Zum Mahnwesen
          </Link>
        </Banner>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.label} to={card.to}>
            <Card className="h-full transition hover:border-accent/40">
              <p className="text-sm text-muted">{card.label}</p>
              <p className="mt-3 text-3xl font-semibold">{card.value}</p>
            </Card>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold">Schnellstart</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="rounded-xl bg-accent px-3 py-2 text-sm text-white" to="/kunden">
              Kunde anlegen
            </Link>
            {settings.features.quotes ? (
              <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/angebote">
                Angebot erstellen
              </Link>
            ) : null}
            <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/auftraege">
              Auftrag erfassen
            </Link>
            <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/rechnungen">
              Rechnung stellen
            </Link>
            {settings.features.time_tracking ? (
              <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/zeiterfassung">
                Zeit erfassen
              </Link>
            ) : null}
            {settings.features.work_reports ? (
              <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/rapporte">
                Rapport schreiben
              </Link>
            ) : null}
            {settings.features.expenses ? (
              <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/ausgaben">
                Ausgabe erfassen
              </Link>
            ) : null}
            <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/einstellungen">
              Firmendaten prüfen
            </Link>
          </div>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Aktive Module</h2>
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {(stats?.enabledModules ?? []).map((moduleName) => (
              <li key={moduleName}>{moduleName}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
