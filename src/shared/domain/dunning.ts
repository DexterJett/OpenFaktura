import { t } from '../i18n'
import type { DunningLevel, DunningSettings } from '../types'

export function nextDunningLevel(currentLevel: number): DunningLevel | null {
  if (currentLevel <= 0) {
    return 1
  }
  if (currentLevel === 1) {
    return 2
  }
  if (currentLevel === 2) {
    return 3
  }
  return null
}

export function dunningLevelLabel(level: number): string {
  if (level === 1 || level === 2 || level === 3) {
    return t(`labels.dunningLevel.${level}`)
  }
  return t('labels.dunningLevel.none')
}

export function dunningLevelSettings(settings: DunningSettings, level: DunningLevel) {
  if (level === 1) {
    return settings.level1
  }
  if (level === 2) {
    return settings.level2
  }
  return settings.level3
}
