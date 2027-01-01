import { useEffect, useState } from 'react'
import { FolderOpen, FileJson, FileSpreadsheet } from 'lucide-react'
import type { ImportHistoryEntry, ImportState } from '@shared/api'
import { Button, Card } from './ui'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'
import { useToast } from './ToastProvider'

export function ImportSettingsCard() {
  const { t } = useI18n()
  const toast = useToast()
  const [state, setState] = useState<ImportState | null>(null)
  const [error, setError] = useState('')

  async function refresh(): Promise<void> {
    const next = await window.openfaktura.invoiceImport.getState()
    setState(next)
  }

  useEffect(() => {
    void refresh().catch((err: unknown) => setError(errorMessage(err)))
    return window.openfaktura.invoiceImport.onProcessed(() => {
      void refresh().catch((err: unknown) => setError(errorMessage(err)))
    })
  }, [])

  async function toggleEnabled(enabled: boolean): Promise<void> {
    setError('')
    try {
      const next = await window.openfaktura.invoiceImport.setEnabled(enabled)
      setState(next)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function openFolder(): Promise<void> {
    setError('')
    try {
      const opened = await window.openfaktura.invoiceImport.openFolder()
      if (!opened) {
        setError(t('settings.importFolderFailed'))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function saveSample(format: 'json' | 'csv'): Promise<void> {
    setError('')
    try {
      const result = await window.openfaktura.invoiceImport.saveSample(format)
      if (!result.canceled) {
        toast.success(t('settings.importSampleSaved', { path: result.filePath ?? '' }))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Card className="space-y-5">
      <div>
        <p className="text-sm font-semibold">{t('settings.importTitle')}</p>
        <p className="mt-2 text-sm text-ink">{t('settings.importExplain1')}</p>
        <p className="mt-1 text-sm text-ink">{t('settings.importExplain2')}</p>
        <p className="mt-1 text-sm text-ink">{t('settings.importExplain3')}</p>
      </div>

      {error ? <p className="text-sm text-warn">{error}</p> : null}

      <label className="flex items-center justify-between rounded-xl border border-line px-3 py-3 text-sm">
        <span>
          <span className="block font-medium">{t('settings.importEnabled')}</span>
          <span className="text-muted">{t('settings.importEnabledHint')}</span>
        </span>
        <input
          type="checkbox"
          checked={state?.enabled ?? true}
          onChange={(event) => void toggleEnabled(event.target.checked)}
        />
      </label>

      {state?.folderPath ? (
        <p className="break-all text-sm text-muted">
          {t('settings.importFolderPath', { path: state.folderPath })}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void openFolder()}>
          <FolderOpen className="h-4 w-4" strokeWidth={1.8} />
          {t('settings.importOpenFolder')}
        </Button>
        <Button variant="secondary" onClick={() => void saveSample('json')}>
          <FileJson className="h-4 w-4" strokeWidth={1.8} />
          {t('settings.importSaveJson')}
        </Button>
        <Button variant="secondary" onClick={() => void saveSample('csv')}>
          <FileSpreadsheet className="h-4 w-4" strokeWidth={1.8} />
          {t('settings.importSaveCsv')}
        </Button>
      </div>

      <div>
        <p className="text-sm font-semibold">{t('settings.importHistory')}</p>
        {state?.history.length ? (
          <ul className="mt-3 space-y-2">
            {state.history.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">{t('settings.importHistoryEmpty')}</p>
        )}
      </div>
    </Card>
  )
}

function HistoryRow({ entry }: { entry: ImportHistoryEntry }) {
  const { t } = useI18n()
  const statusLabel =
    entry.status === 'success'
      ? t('settings.importStatusSuccess')
      : entry.status === 'skipped'
        ? t('settings.importStatusSkipped')
        : t('settings.importStatusError')
  const tone =
    entry.status === 'success' ? 'text-accent-dark' : entry.status === 'skipped' ? 'text-muted' : 'text-warn'

  return (
    <li className="rounded-xl border border-line px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{entry.fileName}</span>
        <span className={tone}>{statusLabel}</span>
      </div>
      <p className="mt-1 text-muted">{entry.message}</p>
    </li>
  )
}
