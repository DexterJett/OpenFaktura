import { t } from '@shared/i18n'

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.replace(/^Error invoking remote method '[^']+': Error: /, '')
  }
  return t('app.unexpectedError')
}
