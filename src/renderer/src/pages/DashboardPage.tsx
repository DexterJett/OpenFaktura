import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Banknote,
  Briefcase,
  ClipboardList,
  Clock3,
  FileText,
  Package,
  Plus,
  Receipt,
  Repeat,
  TriangleAlert,
  Users,
  Wallet
} from 'lucide-react'
import { formatMoney } from '@shared/domain/money'
import type { AppSettings, DashboardStats } from '@shared/types'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Banner, Card, IconBadge, PageHeader } from '../components/ui'
import { errorMessage } from '../lib/errors'

interface DashboardCard {
  label: string
  value: number | null
  display?: 'money'
  currency?: DashboardStats['paidRevenueCurrency']
  to: string
  icon: LucideIcon
}

export function DashboardPage({ settings }: { settings: AppSettings }) {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void window.openfaktura.dashboard
      .stats()
      .then(setStats)
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [settings])

  const cards: DashboardCard[] = [
    { label: 'Kunden', value: stats?.customerCount ?? null, to: '/kunden', icon: Users },
    ...(settings.features.quotes
      ? [{ label: 'Angebote', value: stats?.quoteCount ?? null, to: '/angebote', icon: FileText }]
      : []),
    { label: 'Aufträge', value: stats?.orderCount ?? null, to: '/auftraege', icon: Briefcase },
    { label: 'Offene Rechnungen', value: stats?.openInvoiceCount ?? null, to: '/rechnungen', icon: Receipt },
    { label: 'Überfällige Rechnungen', value: stats?.overdueInvoiceCount ?? null, to: '/rechnungen', icon: TriangleAlert },
    {
      label: 'Bezahlter Umsatz',
      value: stats?.paidRevenue ?? null,
      display: 'money',
      currency: stats?.paidRevenueCurrency,
      to: '/rechnungen',
      icon: Banknote
    },
    { label: 'Katalog-Einträge', value: stats?.catalogCount ?? null, to: '/katalog', icon: Package },
    ...(settings.features.recurring_invoices
      ? [{ label: 'Fällige Vorlagen', value: stats?.dueRecurringCount ?? null, to: '/wiederkehrend', icon: Repeat }]
      : []),
    ...(settings.features.dunning
      ? [{ label: 'Mahnungen fällig', value: stats?.dunningNeededCount ?? null, to: '/mahnwesen', icon: TriangleAlert }]
      : []),
    ...(settings.features.time_tracking
      ? [{ label: 'Offene Stunden', value: stats?.unbilledTimeCount ?? null, to: '/zeiterfassung', icon: Clock3 }]
      : []),
    ...(settings.features.work_reports
      ? [{ label: 'Arbeitsrapporte', value: stats?.workReportCount ?? null, to: '/rapporte', icon: ClipboardList }]
      : []),
    ...(settings.features.expenses
      ? [{ label: 'Ausgaben', value: stats?.expenseCount ?? null, to: '/ausgaben', icon: Wallet }]
      : []),
    ...(settings.features.revenue_overview
      ? [
          {
            label: 'Einnahmen-Übersicht',
            value: stats?.paidRevenue ?? null,
            display: 'money' as const,
            currency: stats?.paidRevenueCurrency,
            to: '/einnahmen',
            icon: Banknote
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
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.label} to={card.to}>
              <Card hover className="h-full">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-muted">{card.label}</p>
                  <IconBadge>
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </IconBadge>
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight">
                  {card.value === null ? (
                    '–'
                  ) : card.display === 'money' ? (
                    <AnimatedNumber
                      value={card.value}
                      format={(next) => formatMoney(next, card.currency ?? settings.bank.defaultCurrency)}
                    />
                  ) : (
                    <AnimatedNumber value={card.value} />
                  )}
                </p>
              </Card>
            </Link>
          )
        })}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold">Schnellstart</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <QuickLink to="/kunden" primary>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              Kunde anlegen
            </QuickLink>
            {settings.features.quotes ? <QuickLink to="/angebote">Angebot erstellen</QuickLink> : null}
            <QuickLink to="/auftraege">Auftrag erfassen</QuickLink>
            <QuickLink to="/rechnungen">Rechnung stellen</QuickLink>
            {settings.features.time_tracking ? <QuickLink to="/zeiterfassung">Zeit erfassen</QuickLink> : null}
            {settings.features.work_reports ? <QuickLink to="/rapporte">Rapport schreiben</QuickLink> : null}
            {settings.features.expenses ? <QuickLink to="/ausgaben">Ausgabe erfassen</QuickLink> : null}
            <QuickLink to="/einstellungen">Firmendaten prüfen</QuickLink>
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

function QuickLink({
  to,
  children,
  primary = false
}: {
  to: string
  children: ReactNode
  primary?: boolean
}) {
  return (
    <Link
      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition active:scale-[0.98] ${
        primary ? 'bg-accent-fill text-white hover:bg-accent-fill-hover' : 'border border-line bg-control hover:bg-paper'
      }`}
      to={to}
    >
      {children}
    </Link>
  )
}
