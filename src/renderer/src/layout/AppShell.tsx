import { NavLink, Outlet } from 'react-router-dom'
import type { AppSettings, FeatureToggles } from '@shared/types'

interface NavItem {
  to: string
  label: string
  feature?: keyof FeatureToggles
  always?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Übersicht', always: true },
  { to: '/kunden', label: 'Kunden', always: true },
  { to: '/katalog', label: 'Katalog', always: true },
  { to: '/angebote', label: 'Angebote', feature: 'quotes' },
  { to: '/auftraege', label: 'Aufträge', always: true },
  { to: '/rechnungen', label: 'Rechnungen', always: true },
  { to: '/gutschriften', label: 'Gutschriften', feature: 'partial_and_credit_notes' },
  { to: '/wiederkehrend', label: 'Wiederkehrend', feature: 'recurring_invoices' },
  { to: '/mahnwesen', label: 'Mahnwesen', feature: 'dunning' },
  { to: '/zeiterfassung', label: 'Zeiterfassung', feature: 'time_tracking' },
  { to: '/ausgaben', label: 'Ausgaben', feature: 'expenses' },
  { to: '/rapporte', label: 'Arbeitsrapporte', feature: 'work_reports' },
  { to: '/einnahmen', label: 'Einnahmen', feature: 'revenue_overview' },
  { to: '/einstellungen', label: 'Einstellungen', always: true }
]

export function AppShell({ settings }: { settings: AppSettings }) {
  const items = NAV_ITEMS.filter((item) => item.always || (item.feature && settings.features[item.feature]))
  const company = settings.company.companyName || 'OpenFaktura'

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-[#efeae0] px-4 py-5">
        <div className="mb-6 flex items-center gap-3 px-2">
          {settings.company.logoDataUrl ? (
            <img
              src={settings.company.logoDataUrl}
              alt="Firmenlogo"
              className="h-10 w-10 rounded-xl object-contain bg-white"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-white">
              OF
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{company}</p>
            <p className="text-xs text-muted">Lokale Fakturierung</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2 text-sm transition ${
                  isActive ? 'bg-accent text-white' : 'text-ink hover:bg-white/70'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="px-2 pt-4 text-xs text-muted">Daten bleiben auf diesem Rechner.</p>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto px-8 py-7">
        <Outlet />
      </main>
    </div>
  )
}
