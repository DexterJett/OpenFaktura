import { useCallback, useEffect, useState } from 'react'
import { readEffectsEnabled, writeEffectsEnabled } from '../lib/preferences'

export function useEffectsPreference(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState(() => readEffectsEnabled())

  useEffect(() => {
    const sync = (): void => setEnabled(readEffectsEnabled())
    window.addEventListener('openfaktura:effects', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('openfaktura:effects', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const update = useCallback((next: boolean) => {
    writeEffectsEnabled(next)
    document.documentElement.dataset.effects = next ? 'on' : 'off'
    setEnabled(next)
  }, [])

  return [enabled, update]
}
