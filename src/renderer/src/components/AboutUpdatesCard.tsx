import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { manualUpdateFeedback, updatePrimaryActionLabel, type UpdateState } from '@shared/updates'
import { Banner, Button, Card } from './ui'

export function AboutUpdatesCard() {
  const [state, setState] = useState<UpdateState | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void window.openfaktura.updates.getState().then(setState)
    return window.openfaktura.updates.onState(setState)
  }, [])

  async function checkNow(): Promise<void> {
    setBusy(true)
    try {
      const next = await window.openfaktura.updates.check()
      setState(next)
    } finally {
      setBusy(false)
    }
  }

  const feedback = state ? manualUpdateFeedback(state) : 'Version wird geladen…'
  const tone = state?.status === 'error' ? 'error' : state?.status === 'available' || state?.status === 'downloaded' ? 'success' : 'info'

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Über / Updates</p>
        <p className="mt-1 text-sm text-muted">
          OpenFaktura prüft beim Start still nach neuen Versionen. Installiert wird nur, wenn Sie zustimmen.
        </p>
      </div>
      <p className="text-sm">
        Aktuelle Version: <span className="font-medium">{state?.currentVersion ?? '…'}</span>
      </p>
      <Banner tone={tone}>{feedback}</Banner>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void checkNow()} disabled={busy || state?.status === 'checking'}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
          Nach Updates suchen
        </Button>
        {state?.status === 'available' ? (
          <Button variant="secondary" onClick={() => void window.openfaktura.updates.download()}>
            {updatePrimaryActionLabel(state)}
          </Button>
        ) : null}
        {state?.status === 'downloaded' ? (
          <Button variant="secondary" onClick={() => void window.openfaktura.updates.install()}>
            {updatePrimaryActionLabel(state)}
          </Button>
        ) : null}
      </div>
    </Card>
  )
}
