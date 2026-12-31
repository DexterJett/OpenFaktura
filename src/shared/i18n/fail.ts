import { t, type TranslationKey, type TranslationParams } from './translate'

export function fail(key: TranslationKey, params?: TranslationParams): never {
  throw new Error(t(key, params))
}
