import { app } from 'electron'
import { resolveUiLocale, setCurrentLocale } from '../shared/i18n'
import type { AppSettings } from '../shared/types'
import { installApplicationMenu } from './menu'

export function applyUiLocale(settings: AppSettings): void {
  setCurrentLocale(resolveUiLocale(settings.uiLanguage, app.getLocale()))
  installApplicationMenu()
}
