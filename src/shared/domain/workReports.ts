import { resolveDocumentLanguage } from '../i18n/locales'
import type { AppSettings, Customer, WorkReportInput, WorkReportItemInput } from '../types'
import { todayIsoDate } from './dates'

export function emptyWorkReportItem(): WorkReportItemInput {
  return {
    description: '',
    quantity: 1,
    unit: 'Std.'
  }
}

export function emptyWorkReport(
  customer?: Customer | null,
  settings?: Pick<AppSettings, 'documentLanguage'> | null
): WorkReportInput {
  return {
    documentKind: 'work_report',
    customerId: customer?.id ?? 0,
    orderId: null,
    serviceDate: todayIsoDate(),
    billingName: customer?.companyName ?? '',
    billingStreet: customer?.billingStreet ?? '',
    billingZip: customer?.billingZip ?? '',
    billingCity: customer?.billingCity ?? '',
    billingCountry: customer?.billingCountry || 'LI',
    siteStreet: customer?.siteStreet ?? '',
    siteZip: customer?.siteZip ?? '',
    siteCity: customer?.siteCity ?? '',
    siteNotes: customer?.siteNotes ?? '',
    title: '',
    summary: '',
    notes: '',
    signedByCustomer: '',
    signedByStaff: '',
    status: 'draft',
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer?.documentLanguage,
      defaultLanguage: settings?.documentLanguage
    }),
    items: [emptyWorkReportItem()]
  }
}

export function applyCustomerToWorkReport(report: WorkReportInput, customer: Customer): WorkReportInput {
  return {
    ...report,
    customerId: customer.id,
    billingName: customer.companyName,
    billingStreet: customer.billingStreet,
    billingZip: customer.billingZip,
    billingCity: customer.billingCity,
    billingCountry: customer.billingCountry || report.billingCountry,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes,
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer.documentLanguage,
      defaultLanguage: report.documentLanguage
    })
  }
}
