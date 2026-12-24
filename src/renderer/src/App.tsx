import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { AppSettings } from '@shared/types'
import { Banner } from './components/ui'
import { AppShell } from './layout/AppShell'
import { errorMessage } from './lib/errors'
import { CatalogPage } from './pages/CatalogPage'
import { CustomersPage } from './pages/CustomersPage'
import { DashboardPage } from './pages/DashboardPage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SettingsPage } from './pages/SettingsPage'

export default function App() {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [error, setError] = useState('')

  const refreshSettings = useCallback(() => {
    return window.openfaktura.settings
      .get()
      .then(setSettings)
      .catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  useEffect(() => {
    void refreshSettings()
  }, [refreshSettings])

  if (error) {
    return (
      <div className="p-8">
        <Banner tone="error">{error}</Banner>
      </div>
    )
  }

  if (!settings) {
    return <div className="p-8 text-sm text-muted">OpenFaktura wird geladen…</div>
  }

  return (
    <Routes>
      <Route element={<AppShell settings={settings} />}>
        <Route index element={<DashboardPage settings={settings} />} />
        <Route path="kunden" element={<CustomersPage />} />
        <Route path="katalog" element={<CatalogPage settings={settings} />} />
        <Route
          path="einstellungen"
          element={<SettingsPage settings={settings} onSaved={setSettings} />}
        />
        <Route
          path="angebote"
          element={
            settings.features.quotes ? (
              <PlaceholderPage title="Angebote" text="Offerten erstellen, versenden und in Aufträge überführen." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="auftraege"
          element={<PlaceholderPage title="Aufträge" text="Aufträge aus Angeboten oder direkt erfassen." />}
        />
        <Route
          path="rechnungen"
          element={<PlaceholderPage title="Rechnungen" text="Rechnungen stellen, PDF erzeugen und Zahlungen verfolgen." />}
        />
        <Route
          path="gutschriften"
          element={
            settings.features.partial_and_credit_notes ? (
              <PlaceholderPage title="Gutschriften" text="Teilrechnungen, Akonto und Gutschriften." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="wiederkehrend"
          element={
            settings.features.recurring_invoices ? (
              <PlaceholderPage title="Wiederkehrende Rechnungen" text="Regelmässige Rechnungen für laufende Aufträge." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="mahnwesen"
          element={
            settings.features.dunning ? (
              <PlaceholderPage title="Mahnwesen" text="Zahlungserinnerungen und Mahnstufen." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="zeiterfassung"
          element={
            settings.features.time_tracking ? (
              <PlaceholderPage title="Zeiterfassung" text="Stunden auf Aufträge erfassen und später verrechnen." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="ausgaben"
          element={
            settings.features.expenses ? (
              <PlaceholderPage title="Ausgaben" text="Belege und Ausgaben lokal erfassen." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="rapporte"
          element={
            settings.features.work_reports ? (
              <PlaceholderPage title="Arbeitsrapporte" text="Rapporte und Lieferscheine als PDF." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="einnahmen"
          element={
            settings.features.revenue_overview ? (
              <PlaceholderPage title="Einnahmen" text="Einfache Übersicht über gestellte und bezahlte Rechnungen." />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
