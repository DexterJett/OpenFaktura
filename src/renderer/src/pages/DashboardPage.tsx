import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
    { label: 'Katalog-Einträge', value: stats?.catalogCount ?? '–', to: '/katalog' },
    { label: 'Aktive Module', value: stats?.enabledModuleCount ?? '–', to: '/einstellungen' }
  ]

  return (
    <div>
      <PageHeader
        title="Übersicht"
        subtitle="Lokaler Arbeitsstand für Kunden, Katalog und eingeschaltete Module."
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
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
            <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to="/katalog">
              Katalog pflegen
            </Link>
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
