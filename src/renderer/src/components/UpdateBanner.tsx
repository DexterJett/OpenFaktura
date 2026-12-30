import { useEffect, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import {
  shouldShowUpdateBanner,
  updateBannerTitle,
  type UpdateState
} from '@shared/updates'
import { Button } from './ui'

export function UpdateBanner() {
  const [state, setState] = useState<UpdateState | null>(null)

  useEffect(() => {
    void window.openfaktura.updates.getState().then(setState)
    return window.openfaktura.updates.onState(setState)
  }, [])

  if (!shouldShowUpdateBanner(state) || !state) {
    return null
  }

  const percent = Math.max(0, Math.min(100, Math.round(state.progressPercent ?? 0)))

  return (
    <div className="mb-5 rounded-2xl border border-accent/25 bg-accent/10 px-4 py-3 text-sm text-ink shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{updateBannerTitle(state)}</p>
          {state.status === 'downloading' ? (
            <p className="mt-0.5 text-xs text-muted">{percent} % heruntergeladen</p>
          ) : null}
          {state.status === 'downloaded' ? (
            <p className="mt-0.5 text-xs text-muted">Die Installation startet erst nach Ihrer Bestätigung.</p>
          ) : null}
        </div>
        {state.status === 'available' ? (
          <Button onClick={() => void window.openfaktura.updates.download()}>
            <Download className="h-4 w-4" strokeWidth={1.8} />
            Jetzt aktualisieren
          </Button>
        ) : null}
        {state.status === 'downloaded' ? (
          <Button onClick={() => void window.openfaktura.updates.install()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
            Neu starten & installieren
          </Button>
        ) : null}
      </div>
      {state.status === 'downloading' ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent-fill transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
    </div>
  )
}
