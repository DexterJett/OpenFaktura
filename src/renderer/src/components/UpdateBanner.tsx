import { useEffect, useState } from 'react'
import { Download, ExternalLink, RefreshCw } from 'lucide-react'
import {
  shouldShowUpdateBanner,
  updateBannerTitle,
  updatePrimaryActionLabel,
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
  const ActionIcon = !state.canAutoInstall ? ExternalLink : state.status === 'downloaded' ? RefreshCw : Download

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
          {state.status === 'available' && !state.canAutoInstall ? (
            <p className="mt-0.5 text-xs text-muted">
              Automatische Installation braucht eine signierte Mac-App. Bitte die neue Version von der Release-Seite laden.
            </p>
          ) : null}
        </div>
        {state.status === 'available' ? (
          <Button onClick={() => void window.openfaktura.updates.download()}>
            <ActionIcon className="h-4 w-4" strokeWidth={1.8} />
            {updatePrimaryActionLabel(state)}
          </Button>
        ) : null}
        {state.status === 'downloaded' ? (
          <Button onClick={() => void window.openfaktura.updates.install()}>
            <ActionIcon className="h-4 w-4" strokeWidth={1.8} />
            {updatePrimaryActionLabel(state)}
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
