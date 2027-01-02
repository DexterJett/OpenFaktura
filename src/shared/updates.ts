import { t } from './i18n'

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

/** Windows: stilles NSIS-Update (`/S`) und App danach wieder starten (`--force-run`). */
export const WINDOWS_SILENT_UPDATE_INSTALL = {
  isSilent: true,
  isForceRunAfter: true
} as const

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
    message: packaged ? null : t('updates.unpackaged'),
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
    return t('updates.bannerReady', { version: state.availableVersion })
  }
  if (state.status === 'downloading' && state.availableVersion) {
    return t('updates.bannerDownloading', { version: state.availableVersion })
  }
  if (state.availableVersion) {
    return t('updates.bannerAvailable', { version: state.availableVersion })
  }
  return t('updates.bannerFallback')
}

export function updatePrimaryActionLabel(state: UpdateState): string {
  if (!state.canAutoInstall) {
    return t('updates.openDownloadPage')
  }
  if (state.status === 'downloaded') {
    return t('updates.restartAndUpdate')
  }
  return t('updates.updateNow')
}

export function manualUpdateFeedback(state: UpdateState): string {
  if (!state.packaged) {
    return t('updates.unpackaged')
  }
  if (state.status === 'not-available') {
    return t('updates.upToDate', { version: state.currentVersion })
  }
  if (state.status === 'available' && state.availableVersion) {
    if (!state.canAutoInstall) {
      return t('updates.availableUnsigned', { version: state.availableVersion })
    }
    return t('updates.available', { version: state.availableVersion })
  }
  if (state.status === 'downloading') {
    return t('updates.downloading', { percent: Math.round(state.progressPercent ?? 0) })
  }
  if (state.status === 'downloaded' && state.availableVersion) {
    return t('updates.ready', { version: state.availableVersion })
  }
  if (state.status === 'error') {
    return state.message || t('updates.checkFailed')
  }
  if (state.status === 'checking') {
    return t('updates.checking')
  }
  return t('updates.currentVersionFallback', { version: state.currentVersion })
}
