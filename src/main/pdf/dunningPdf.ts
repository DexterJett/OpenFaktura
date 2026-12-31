import PDFDocument from 'pdfkit'
import { formatMoney } from '../../shared/domain/money'
import { getQrBillReadiness } from '../../shared/domain/qrBill'
import { formatDocumentDate, td } from '../../shared/i18n/document'
import type { AppSettings, DunningNotice, Invoice } from '../../shared/types'
import { attachQrPaymentSlip, collectPdf, drawAddressBlock, drawCompanyHeader, PDF_FONT, PDF_FONT_BOLD, registerPdfFonts } from './pdfCommon'


export async function generateDunningPdf(
  notice: DunningNotice,
  invoice: Invoice,
  settings: AppSettings
): Promise<Buffer> {
  const locale = invoice.documentLanguage
  const title = td(locale, `labels.dunningLevel.${notice.level}`)
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${title} ${invoice.invoiceNumber}`,
      Author: settings.company.companyName || 'OpenFaktura'
    }
  })
  registerPdfFonts(doc)

  const pageWidth = doc.page.width
  const left = 50
  const right = pageWidth - 50
  drawCompanyHeader(doc, settings, locale)

  let y = 130
  doc.font(PDF_FONT_BOLD).fontSize(20).fillColor('#1f2a2e')
  doc.text(title, left, y)
  doc.font(PDF_FONT).fontSize(11).fillColor('#5d6b70')
  doc.text(td(locale, 'pdf.dunningRegarding', { number: invoice.invoiceNumber }), left, y + 26)

  const metaX = 340
  const meta = [
    [td(locale, 'pdf.noticeDate'), formatDocumentDate(notice.noticeDate, locale)],
    [td(locale, 'pdf.newDeadline'), formatDocumentDate(notice.dueDate, locale)],
    [td(locale, 'pdf.invoiceDate'), formatDocumentDate(invoice.issueDate, locale)],
    [td(locale, 'pdf.originallyDue'), formatDocumentDate(invoice.dueDate, locale)]
  ]
  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 90 })
    doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 94, rowY, { width: 110 })
  })

  y = 210
  y = drawAddressBlock(
    doc,
    td(locale, 'pdf.billingAddress'),
    [
      invoice.billingName,
      invoice.billingStreet,
      [invoice.billingZip, invoice.billingCity].filter(Boolean).join(' '),
      invoice.billingCountry
    ],
    left,
    y
  )

  y += 18
  doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e')
  doc.text(td(locale, 'pdf.greeting'), left, y, { width: right - left })
  y += 18
  const intro =
    notice.level === 1
      ? td(locale, 'pdf.reminderIntro', {
          number: invoice.invoiceNumber,
          date: formatDocumentDate(invoice.issueDate, locale)
        })
      : td(locale, 'pdf.dunningIntro', {
          number: invoice.invoiceNumber,
          date: formatDocumentDate(invoice.issueDate, locale)
        })
  doc.text(intro, left, y, { width: right - left })
  y += 36

  const rows = [
    [td(locale, 'pdf.openInvoiceAmount'), formatMoney(invoice.grandTotal, invoice.currency)],
    notice.feeAmount > 0 ? [td(locale, 'pdf.dunningFee'), formatMoney(notice.feeAmount, invoice.currency)] : null,
    [td(locale, 'pdf.newTotal'), formatMoney(notice.totalDue, invoice.currency)]
  ].filter((row): row is [string, string] => Boolean(row))

  rows.forEach((row, index) => {
    const bold = index === rows.length - 1
    doc.font(bold ? PDF_FONT_BOLD : PDF_FONT).fontSize(11).fillColor('#1f2a2e')
    doc.text(row[0], left, y, { width: 240 })
    doc.text(row[1], 340, y, { width: 155, align: 'right' })
    y += 16
  })

  y += 12
  doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e')
  doc.text(td(locale, 'pdf.pleasePayBy', { date: formatDocumentDate(notice.dueDate, locale) }), left, y, {
    width: right - left
  })
  y += 20

  const qrReady = getQrBillReadiness(settings)
  if (!settings.features.qr_bill) {
    const bankLines = [
      settings.bank.accountHolder || settings.company.companyName,
      settings.bank.bankName,
      settings.bank.iban ? td(locale, 'pdf.iban', { iban: settings.bank.iban }) : '',
      settings.bank.bic ? td(locale, 'pdf.bic', { bic: settings.bank.bic }) : '',
      invoice.qrReference ? td(locale, 'pdf.reference', { reference: invoice.qrReference }) : ''
    ].filter(Boolean)
    if (bankLines.length) {
      doc.font(PDF_FONT_BOLD).fontSize(9).text(td(locale, 'pdf.bankDetails'), left, y)
      y += 13
      doc.font(PDF_FONT).fontSize(9).text(bankLines.join('\n'), left, y, { width: right - left })
      y += bankLines.length * 12 + 8
    }
  } else if (!qrReady.ready) {
    doc.font(PDF_FONT).fontSize(9).fillColor('#9a4d2e').text(qrReady.message, left, y, {
      width: right - left
    })
    y += 28
  }

  if (notice.notes) {
    doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e').text(notice.notes, left, y, {
      width: right - left
    })
    y += 20
  }

  if (settings.company.footerText) {
    doc.font(PDF_FONT).fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
      width: right - left
    })
  }

  if (settings.features.qr_bill && qrReady.ready) {
    attachQrPaymentSlip(doc, settings, {
      amount: notice.totalDue,
      currency: invoice.currency,
      billingName: invoice.billingName,
      billingStreet: invoice.billingStreet,
      billingZip: invoice.billingZip,
      billingCity: invoice.billingCity,
      billingCountry: invoice.billingCountry,
      reference: invoice.qrReference,
      message: `${title} ${invoice.invoiceNumber}`,
      language: locale
    })
  }

  return collectPdf(doc)
}

export function defaultDunningPdfName(notice: DunningNotice, invoice: Invoice): string {
  const locale = invoice.documentLanguage
  const prefix =
    notice.level === 1
      ? td(locale, 'pdf.reminderFilename')
      : notice.level === 2
        ? td(locale, 'pdf.dunning1Filename')
        : td(locale, 'pdf.dunning2Filename')
  return `${prefix}-${invoice.invoiceNumber}.pdf`
}
