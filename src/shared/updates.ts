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
  canAutoInstall: boolean
  releasesUrl: string
}

export const GITHUB_RELEASES_URL = 'https://github.com/DexterJett/OpenFaktura/releases/latest'

export function createInitialUpdateState(
  currentVersion: string,
  packaged: boolean,
  canAutoInstall = packaged
): UpdateState {
  return {
    status: packaged ? 'idle' : 'unsupported',
    currentVersion,
    availableVersion: null,
    progressPercent: null,
    message: packaged ? null : 'Updates sind nur in der installierten Desktop-App verfügbar.',
    packaged,
    canAutoInstall: packaged && canAutoInstall,
    releasesUrl: GITHUB_RELEASES_URL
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

export function updatePrimaryActionLabel(state: UpdateState): string {
  if (!state.canAutoInstall) {
    return 'Download-Seite öffnen'
  }
  if (state.status === 'downloaded') {
    return 'Neu starten & installieren'
  }
  return 'Jetzt aktualisieren'
}

export function manualUpdateFeedback(state: UpdateState): string {
  if (!state.packaged) {
    return 'Updates sind nur in der installierten Desktop-App verfügbar.'
  }
  if (state.status === 'not-available') {
    return `OpenFaktura ist aktuell (Version ${state.currentVersion}).`
  }
  if (state.status === 'available' && state.availableVersion) {
    if (!state.canAutoInstall) {
      return `Version ${state.availableVersion} ist verfügbar. Auf diesem Mac bitte die neue Version von der Release-Seite laden, weil die App noch nicht signiert ist.`
    }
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
