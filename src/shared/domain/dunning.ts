import type { DunningLevel, DunningSettings } from '../types'
import { DUNNING_LEVEL_LABELS } from '../types'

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
    return DUNNING_LEVEL_LABELS[level]
  }
  return 'Keine Mahnung'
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
