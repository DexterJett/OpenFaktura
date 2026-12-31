export {
  APP_LOCALES,
  DEFAULT_LOCALE,
  INTL_LOCALES,
  LOCALE_NATIVE_NAMES,
  isAppLocale,
  isUiLanguageSetting,
  parseAppLocale,
  parseCustomerDocumentLanguage,
  qrBillLanguage,
  resolveDocumentLanguage,
  resolveSystemLocale,
  resolveUiLocale,
  type AppLocale,
  type CustomerDocumentLanguage,
  type UiLanguageSetting
} from './locales'
export {
  flattenKeys,
  getCatalog,
  getCurrentLocale,
  interpolate,
  setCurrentLocale,
  t,
  translate,
  type Messages,
  type TranslationKey,
  type TranslationParams
} from './translate'
export { de } from './messages/de'
export { en } from './messages/en'
export { fr } from './messages/fr'
export { it } from './messages/it'
export { pl } from './messages/pl'
export { pt } from './messages/pt'
