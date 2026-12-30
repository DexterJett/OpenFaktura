export type UpdateStatus =
  | 'idle'
  | 'unsupported'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'

export interface UpdateState {
  status: UpdateStatus
  currentVersion: string
  availableVersion: string | null
  progressPercent: number | null
  message: string | null
  packaged: boolean
}

export function createInitialUpdateState(currentVersion: string, packaged: boolean): UpdateState {
  return {
    status: packaged ? 'idle' : 'unsupported',
    currentVersion,
    availableVersion: null,
    progressPercent: null,
    message: packaged ? null : 'Updates sind nur in der installierten Windows-App verfügbar.',
    packaged
  }
}

export function shouldShowUpdateBanner(state: UpdateState | null): boolean {
  if (!state) {
    return false
  }
  return state.status === 'available' || state.status === 'downloading' || state.status === 'downloaded'
}

export function updateBannerTitle(state: UpdateState): string {
  if (state.status === 'downloaded' && state.availableVersion) {
    return `Version ${state.availableVersion} ist bereit`
  }
  if (state.status === 'downloading' && state.availableVersion) {
    return `Version ${state.availableVersion} wird geladen`
  }
  if (state.availableVersion) {
    return `Version ${state.availableVersion} verfügbar`
  }
  return 'Update verfügbar'
}

export function manualUpdateFeedback(state: UpdateState): string {
  if (!state.packaged) {
    return 'Updates sind nur in der installierten Windows-App verfügbar.'
  }
  if (state.status === 'not-available') {
    return `OpenFaktura ist aktuell (Version ${state.currentVersion}).`
  }
  if (state.status === 'available' && state.availableVersion) {
    return `Version ${state.availableVersion} ist verfügbar.`
  }
  if (state.status === 'downloading') {
    return `Update wird geladen (${Math.round(state.progressPercent ?? 0)} %).`
  }
  if (state.status === 'downloaded' && state.availableVersion) {
    return `Version ${state.availableVersion} ist bereit zur Installation.`
  }
  if (state.status === 'error') {
    return state.message || 'Die Update-Prüfung ist fehlgeschlagen.'
  }
  if (state.status === 'checking') {
    return 'Es wird nach Updates gesucht…'
  }
  return `Aktuelle Version: ${state.currentVersion}`
}
