import PDFDocument from 'pdfkit'
import { formatDateDe } from '../../shared/domain/dates'
import { dunningLevelLabel } from '../../shared/domain/dunning'
import { formatMoney } from '../../shared/domain/money'
import { getQrBillReadiness } from '../../shared/domain/qrBill'
import type { AppSettings, DunningNotice, Invoice } from '../../shared/types'
import { attachQrPaymentSlip, collectPdf, drawAddressBlock, drawCompanyHeader } from './pdfCommon'

export async function generateDunningPdf(
  notice: DunningNotice,
  invoice: Invoice,
  settings: AppSettings
): Promise<Buffer> {
  const title = dunningLevelLabel(notice.level)
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${title} ${invoice.invoiceNumber}`,
      Author: settings.company.companyName || 'OpenFaktura'
    }
  })

  const pageWidth = doc.page.width
  const left = 50
  const right = pageWidth - 50
  drawCompanyHeader(doc, settings)

  let y = 130
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#1f2a2e')
  doc.text(title, left, y)
  doc.font('Helvetica').fontSize(11).fillColor('#5d6b70')
  doc.text(`Zu Rechnung ${invoice.invoiceNumber}`, left, y + 26)

  const metaX = 340
  const meta = [
    ['Mahndatum', formatDateDe(notice.noticeDate)],
    ['Neue Frist', formatDateDe(notice.dueDate)],
    ['Rechnungsdatum', formatDateDe(invoice.issueDate)],
    ['Ursprünglich fällig', formatDateDe(invoice.dueDate)]
  ]
  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font('Helvetica').fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 90 })
    doc.font('Helvetica').fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 94, rowY, { width: 110 })
  })

  y = 210
  y = drawAddressBlock(
    doc,
    'Rechnungsadresse',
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
  doc.font('Helvetica').fontSize(10).fillColor('#1f2a2e')
  const intro =
    notice.level === 1
      ? `wir möchten Sie freundlich daran erinnern, dass die Rechnung ${invoice.invoiceNumber} vom ${formatDateDe(invoice.issueDate)} noch offen ist.`
      : `trotz unserer bisherigen Hinweise ist die Rechnung ${invoice.invoiceNumber} vom ${formatDateDe(invoice.issueDate)} weiterhin unbezahlt.`
  doc.text(intro, left, y, { width: right - left })
  y += 36

  const rows = [
    ['Offener Rechnungsbetrag', formatMoney(invoice.grandTotal, invoice.currency)],
    notice.feeAmount > 0 ? ['Mahngebühr', formatMoney(notice.feeAmount, invoice.currency)] : null,
    ['Neuer Gesamtbetrag', formatMoney(notice.totalDue, invoice.currency)]
  ].filter((row): row is [string, string] => Boolean(row))

  rows.forEach((row, index) => {
    const bold = index === rows.length - 1
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(11).fillColor('#1f2a2e')
    doc.text(row[0], left, y, { width: 240 })
    doc.text(row[1], 340, y, { width: 155, align: 'right' })
    y += 16
  })

  y += 12
  doc.font('Helvetica').fontSize(10).fillColor('#1f2a2e')
  doc.text(
    `Bitte überweisen Sie den Betrag bis zum ${formatDateDe(notice.dueDate)}.`,
    left,
    y,
    { width: right - left }
  )
  y += 20

  const qrReady = getQrBillReadiness(settings)
  if (!settings.features.qr_bill) {
    const bankLines = [
      settings.bank.accountHolder || settings.company.companyName,
      settings.bank.bankName,
      settings.bank.iban ? `IBAN ${settings.bank.iban}` : '',
      settings.bank.bic ? `BIC ${settings.bank.bic}` : '',
      invoice.qrReference ? `Referenz ${invoice.qrReference}` : ''
    ].filter(Boolean)
    if (bankLines.length) {
      doc.font('Helvetica-Bold').fontSize(9).text('Bankverbindung', left, y)
      y += 13
      doc.font('Helvetica').fontSize(9).text(bankLines.join('\n'), left, y, { width: right - left })
      y += bankLines.length * 12 + 8
    }
  } else if (!qrReady.ready) {
    doc.font('Helvetica').fontSize(9).fillColor('#9a4d2e').text(qrReady.message, left, y, {
      width: right - left
    })
    y += 28
  }

  if (notice.notes) {
    doc.font('Helvetica').fontSize(9).fillColor('#1f2a2e').text(notice.notes, left, y, {
      width: right - left
    })
    y += 20
  }

  if (settings.company.footerText) {
    doc.font('Helvetica').fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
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
      message: `${title} ${invoice.invoiceNumber}`
    })
  }

  return collectPdf(doc)
}

export function defaultDunningPdfName(notice: DunningNotice, invoice: Invoice): string {
  const prefix = notice.level === 1 ? 'Zahlungserinnerung' : notice.level === 2 ? 'Mahnung-1' : 'Mahnung-2'
  return `${prefix}-${invoice.invoiceNumber}.pdf`
}
