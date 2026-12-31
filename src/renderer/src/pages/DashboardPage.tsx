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
import { useI18n } from '../i18n/I18nProvider'

interface DashboardCard {
  label: string
  value: number | null
  display?: 'money'
  currency?: DashboardStats['paidRevenueCurrency']
  to: string
  icon: LucideIcon
}

export function DashboardPage({ settings }: { settings: AppSettings }) {
  const { t } = useI18n()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void window.openfaktura.dashboard
      .stats()
      .then(setStats)
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [settings])

  const cards: DashboardCard[] = [
    { label: t('dashboard.customers'), value: stats?.customerCount ?? null, to: '/kunden', icon: Users },
    ...(settings.features.quotes
      ? [{ label: t('dashboard.quotes'), value: stats?.quoteCount ?? null, to: '/angebote', icon: FileText }]
      : []),
    { label: t('dashboard.orders'), value: stats?.orderCount ?? null, to: '/auftraege', icon: Briefcase },
    { label: t('dashboard.openInvoices'), value: stats?.openInvoiceCount ?? null, to: '/rechnungen', icon: Receipt },
    { label: t('dashboard.overdueInvoices'), value: stats?.overdueInvoiceCount ?? null, to: '/rechnungen', icon: TriangleAlert },
    {
      label: t('dashboard.paidRevenue'),
      value: stats?.paidRevenue ?? null,
      display: 'money',
      currency: stats?.paidRevenueCurrency,
      to: '/rechnungen',
      icon: Banknote
    },
    { label: t('dashboard.catalogItems'), value: stats?.catalogCount ?? null, to: '/katalog', icon: Package },
    ...(settings.features.recurring_invoices
      ? [{ label: t('dashboard.dueTemplates'), value: stats?.dueRecurringCount ?? null, to: '/wiederkehrend', icon: Repeat }]
      : []),
    ...(settings.features.dunning
      ? [{ label: t('dashboard.dunningDue'), value: stats?.dunningNeededCount ?? null, to: '/mahnwesen', icon: TriangleAlert }]
      : []),
    ...(settings.features.time_tracking
      ? [{ label: t('dashboard.openHours'), value: stats?.unbilledTimeCount ?? null, to: '/zeiterfassung', icon: Clock3 }]
      : []),
    ...(settings.features.work_reports
      ? [{ label: t('dashboard.workReports'), value: stats?.workReportCount ?? null, to: '/rapporte', icon: ClipboardList }]
      : []),
    ...(settings.features.expenses
      ? [{ label: t('dashboard.expenses'), value: stats?.expenseCount ?? null, to: '/ausgaben', icon: Wallet }]
      : []),
    ...(settings.features.revenue_overview
      ? [
          {
            label: t('dashboard.revenueOverview'),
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
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {settings.features.recurring_invoices && (stats?.dueRecurringCount ?? 0) > 0 ? (
        <Banner tone="info">
          {(stats?.dueRecurringCount ?? 0) === 1
            ? t('dashboard.dueTemplatesBanner_one', { count: stats?.dueRecurringCount ?? 0 })
            : t('dashboard.dueTemplatesBanner_other', { count: stats?.dueRecurringCount ?? 0 })}{' '}
          <Link className="underline" to="/wiederkehrend">
            {t('dashboard.billNow')}
          </Link>
        </Banner>
      ) : null}
      {settings.features.dunning && (stats?.dunningNeededCount ?? 0) > 0 ? (
        <Banner tone="info">
          {(stats?.dunningNeededCount ?? 0) === 1
            ? t('dashboard.dunningBanner_one', { count: stats?.dunningNeededCount ?? 0 })
            : t('dashboard.dunningBanner_other', { count: stats?.dunningNeededCount ?? 0 })}{' '}
          <Link className="underline" to="/mahnwesen">
            {t('dashboard.goToDunning')}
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
          <h2 className="text-base font-semibold">{t('dashboard.quickStart')}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <QuickLink to="/kunden" primary>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              {t('dashboard.createCustomer')}
            </QuickLink>
            {settings.features.quotes ? <QuickLink to="/angebote">{t('dashboard.createQuote')}</QuickLink> : null}
            <QuickLink to="/auftraege">{t('dashboard.createOrder')}</QuickLink>
            <QuickLink to="/rechnungen">{t('dashboard.createInvoice')}</QuickLink>
            {settings.features.time_tracking ? <QuickLink to="/zeiterfassung">{t('dashboard.trackTime')}</QuickLink> : null}
            {settings.features.work_reports ? <QuickLink to="/rapporte">{t('dashboard.writeReport')}</QuickLink> : null}
            {settings.features.expenses ? <QuickLink to="/ausgaben">{t('dashboard.createExpense')}</QuickLink> : null}
            <QuickLink to="/einstellungen">{t('dashboard.checkCompany')}</QuickLink>
          </div>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">{t('dashboard.activeModules')}</h2>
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
