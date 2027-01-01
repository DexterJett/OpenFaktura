import { useEffect } from 'react'
import type { ImportFolderResult } from '@shared/api'
import type { TranslationKey, TranslationParams } from '@shared/i18n'
import { useI18n } from '../i18n/I18nProvider'
import { useToast } from './ToastProvider'

function toastForResults(
  results: ImportFolderResult[],
  t: (key: TranslationKey, params?: TranslationParams) => string
): { tone: 'success' | 'error' | 'info'; message: string; invoiceId?: number } | null {
  const created = results.reduce((sum, result) => sum + result.createdCount, 0)
  const skipped = results.reduce((sum, result) => sum + result.skippedCount, 0)
  const errors = results.filter((result) => result.status === 'error')
  const firstInvoiceId = results.flatMap((result) => result.invoiceIds)[0]

  if (created > 0) {
    return {
      tone: 'success',
      message: created === 1 ? t('import.toastCreatedOne') : t('import.toastCreatedMany', { count: created }),
      invoiceId: firstInvoiceId
    }
  }
  if (errors.length) {
    return {
      tone: 'error',
      message: t('import.toastError', { file: errors[0]?.fileName ?? '', message: errors[0]?.message ?? '' })
    }
  }
  if (skipped > 0) {
    return {
      tone: 'info',
      message: t('import.toastSkipped', { count: skipped })
    }
  }
  return null
}

export function InvoiceImportListener() {
  const toast = useToast()
  const { t } = useI18n()

  useEffect(() => {
    return window.openfaktura.invoiceImport.onProcessed((results) => {
      const next = toastForResults(results, t)
      if (!next) {
        return
      }
      const action =
        next.tone === 'success'
          ? { label: t('import.toastOpenInvoices'), to: '/rechnungen', invoiceId: next.invoiceId }
          : undefined
      if (next.tone === 'success') {
        toast.success(next.message, action, 8000)
        return
      }
      if (next.tone === 'error') {
        toast.error(next.message, undefined, 8000)
        return
      }
      toast.info(next.message, undefined, 8000)
    })
  }, [t, toast])

  return null
}
