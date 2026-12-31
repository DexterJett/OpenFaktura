import type { LucideIcon } from 'lucide-react'
import {
  Briefcase,
  ClipboardList,
  Clock3,
  FileText,
  LayoutDashboard,
  Moon,
  Package,
  Receipt,
  Repeat,
  Settings,
  Sun,
  TriangleAlert,
  Users,
  Wallet,
  FileMinus2,
  Banknote
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { AppSettings, FeatureToggles } from '@shared/types'
import type { TranslationKey } from '@shared/i18n'
import { themeLabel } from '@shared/ui/theme'
import { UpdateBanner } from '../components/UpdateBanner'
import { useI18n } from '../i18n/I18nProvider'
import { useTheme } from '../theme/ThemeProvider'

interface NavItem {
  to: string
  labelKey: TranslationKey
  icon: LucideIcon
  feature?: keyof FeatureToggles
  always?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, always: true },
  { to: '/kunden', labelKey: 'nav.customers', icon: Users, always: true },
  { to: '/katalog', labelKey: 'nav.catalog', icon: Package, always: true },
  { to: '/angebote', labelKey: 'nav.quotes', icon: FileText, feature: 'quotes' },
  { to: '/auftraege', labelKey: 'nav.orders', icon: Briefcase, always: true },
  { to: '/rechnungen', labelKey: 'nav.invoices', icon: Receipt, always: true },
  { to: '/gutschriften', labelKey: 'nav.creditNotes', icon: FileMinus2, feature: 'partial_and_credit_notes' },
  { to: '/wiederkehrend', labelKey: 'nav.recurring', icon: Repeat, feature: 'recurring_invoices' },
  { to: '/mahnwesen', labelKey: 'nav.dunning', icon: TriangleAlert, feature: 'dunning' },
  { to: '/zeiterfassung', labelKey: 'nav.timeTracking', icon: Clock3, feature: 'time_tracking' },
  { to: '/ausgaben', labelKey: 'nav.expenses', icon: Wallet, feature: 'expenses' },
  { to: '/rapporte', labelKey: 'nav.workReports', icon: ClipboardList, feature: 'work_reports' },
  { to: '/einnahmen', labelKey: 'nav.revenue', icon: Banknote, feature: 'revenue_overview' },
  { to: '/einstellungen', labelKey: 'nav.settings', icon: Settings, always: true }
]

export function AppShell({ settings }: { settings: AppSettings }) {
  const { t } = useI18n()
  const items = NAV_ITEMS.filter((item) => item.always || (item.feature && settings.features[item.feature]))
  const company = settings.company.companyName || 'OpenFaktura'
  const location = useLocation()
  const { theme, toggleTheme } = useTheme()
  const ThemeIcon = theme === 'dark' ? Sun : Moon

  return (
    <div className="flex h-screen overflow-hidden bg-paper">
      <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-sidebar px-4 py-5">
        <div className="mb-6 flex items-center gap-3 px-2">
          {settings.company.logoDataUrl ? (
            <img
              src={settings.company.logoDataUrl}
              alt={t('app.companyLogo')}
              className="h-10 w-10 rounded-xl bg-control object-contain"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-fill text-sm font-semibold text-white shadow-sm">
              OF
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{company}</p>
            <p className="text-xs text-muted">{t('app.localBilling')}</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition duration-150 ${
                    isActive ? 'bg-accent-fill text-white shadow-sm' : 'text-ink hover:bg-control/80'
                  }`
                }
              >
                <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.8} />
                {t(item.labelKey)}
              </NavLink>
            )
          })}
        </nav>
        <div className="mt-4 space-y-3 px-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-control px-3 py-2 text-sm text-ink transition hover:border-accent/40"
          >
            <span className="flex items-center gap-2">
              <ThemeIcon className="h-4 w-4" strokeWidth={1.8} />
              {themeLabel(theme)}
            </span>
            <span className="text-xs text-muted">{theme === 'dark' ? t('theme.light') : t('theme.dark')}</span>
          </button>
          <p className="px-2 text-xs text-muted">{t('app.dataStaysLocal')}</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto px-8 py-7">
        <UpdateBanner />
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
