import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { AppSettings } from '@shared/types'
import { Banner } from './components/ui'
import { I18nProvider, useI18n } from './i18n/I18nProvider'
import { AppShell } from './layout/AppShell'
import { errorMessage } from './lib/errors'
import { CatalogPage } from './pages/CatalogPage'
import { CustomersPage } from './pages/CustomersPage'
import { DashboardPage } from './pages/DashboardPage'
import { DunningPage } from './pages/DunningPage'
import { InvoicesPage } from './pages/InvoicesPage'
import { OrdersPage } from './pages/OrdersPage'
import { QuotesPage } from './pages/QuotesPage'
import { RecurringPage } from './pages/RecurringPage'
import { RevenuePage } from './pages/RevenuePage'
import { SettingsPage } from './pages/SettingsPage'
import { TimeTrackingPage } from './pages/TimeTrackingPage'
import { WorkReportsPage } from './pages/WorkReportsPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { InvoiceImportListener } from './components/InvoiceImportListener'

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

  return (
    <I18nProvider settings={settings}>
      <AppRoutes settings={settings} error={error} onSaved={setSettings} />
    </I18nProvider>
  )
}

function AppRoutes({
  settings,
  error,
  onSaved
}: {
  settings: AppSettings | null
  error: string
  onSaved: (settings: AppSettings) => void
}) {
  const { t } = useI18n()

  if (error) {
    return (
      <div className="p-8">
        <Banner tone="error">{error}</Banner>
      </div>
    )
  }

  if (!settings) {
    return <div className="p-8 text-sm text-muted">{t('app.loading')}</div>
  }

  return (
    <>
      <InvoiceImportListener />
      <Routes>
      <Route element={<AppShell settings={settings} />}>
        <Route index element={<DashboardPage settings={settings} />} />
        <Route path="kunden" element={<CustomersPage />} />
        <Route path="katalog" element={<CatalogPage settings={settings} />} />
        <Route
          path="einstellungen"
          element={<SettingsPage settings={settings} onSaved={onSaved} />}
        />
        <Route
          path="angebote"
          element={settings.features.quotes ? <QuotesPage settings={settings} /> : <Navigate to="/" replace />}
        />
        <Route path="auftraege" element={<OrdersPage settings={settings} />} />
        <Route path="rechnungen" element={<InvoicesPage settings={settings} />} />
        <Route
          path="gutschriften"
          element={
            settings.features.partial_and_credit_notes ? (
              <InvoicesPage settings={settings} documentType="credit_note" />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="wiederkehrend"
          element={
            settings.features.recurring_invoices ? (
              <RecurringPage settings={settings} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="mahnwesen"
          element={settings.features.dunning ? <DunningPage settings={settings} /> : <Navigate to="/" replace />}
        />
        <Route
          path="zeiterfassung"
          element={
            settings.features.time_tracking ? (
              <TimeTrackingPage settings={settings} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="ausgaben"
          element={
            settings.features.expenses ? <ExpensesPage settings={settings} /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="rapporte"
          element={
            settings.features.work_reports ? (
              <WorkReportsPage settings={settings} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="einnahmen"
          element={
            settings.features.revenue_overview ? (
              <RevenuePage settings={settings} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </>
  )
}
