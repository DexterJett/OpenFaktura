import { APP_LOCALES, LOCALE_NATIVE_NAMES, type AppLocale } from '@shared/i18n'
import { Field, Select } from './ui'
import { useI18n } from '../i18n/I18nProvider'

export function DocumentLanguageSelect({
  value,
  disabled,
  allowDefault = false,
  onChange
}: {
  value: AppLocale | ''
  disabled?: boolean
  allowDefault?: boolean
  onChange: (value: AppLocale | '') => void
}) {
  const { t } = useI18n()
  return (
    <Field label={t('common.documentLanguage')}>
      <Select
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value as AppLocale | '')}
      >
        {allowDefault ? <option value="">{t('customers.documentLanguageDefault')}</option> : null}
        {APP_LOCALES.map((locale) => (
          <option key={locale} value={locale}>
            {LOCALE_NATIVE_NAMES[locale]}
          </option>
        ))}
      </Select>
    </Field>
  )
}
