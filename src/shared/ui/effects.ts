export const EFFECTS_STORAGE_KEY = 'openfaktura.effects'

export function parseEffectsEnabled(raw: string | null | undefined): boolean {
  if (raw === '0' || raw === 'false' || raw === 'off') {
    return false
  }
  return true
}

export function serializeEffectsEnabled(enabled: boolean): string {
  return enabled ? '1' : '0'
}

export function shouldAnimate(effectsEnabled: boolean, reducedMotion: boolean): boolean {
  return effectsEnabled && !reducedMotion
}
