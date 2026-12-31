import PDFDocument from 'pdfkit'
import { calculateDocumentTotals } from '../../shared/domain/documents'
import { formatMoney } from '../../shared/domain/money'
import { formatQuantity } from '../../shared/domain/quantity'
import { getQrBillReadiness } from '../../shared/domain/qrBill'
import { formatDocumentDate, td } from '../../shared/i18n/document'
import type { AppLocale } from '../../shared/i18n/locales'
import { type AppSettings, type Invoice } from '../../shared/types'
import {
  attachQrPaymentSlip,
  collectPdf,
  dataUrlToBuffer,
  drawAddressBlock,
  PDF_FONT,
  PDF_FONT_BOLD,
  registerPdfFonts
} from './pdfCommon'

function attachQrBill(doc: PDFKit.PDFDocument, invoice: Invoice, settings: AppSettings, locale: AppLocale): void {
  if (invoice.documentType === 'credit_note') {
    return
  }
  attachQrPaymentSlip(doc, settings, {
    amount: invoice.grandTotal,
    currency: invoice.currency,
    billingName: invoice.billingName,
    billingStreet: invoice.billingStreet,
    billingZip: invoice.billingZip,
    billingCity: invoice.billingCity,
    billingCountry: invoice.billingCountry,
    reference: invoice.qrReference,
    message: `${td(locale, `labels.invoiceType.${invoice.documentType}`)} ${invoice.invoiceNumber}`,
    language: locale
  })
}

export async function generateInvoicePdf(invoice: Invoice, settings: AppSettings): Promise<Buffer> {
  const locale = invoice.documentLanguage
  const typeLabel = td(locale, `labels.invoiceType.${invoice.documentType}`)
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${typeLabel} ${invoice.invoiceNumber}`,
      Author: settings.company.companyName || 'OpenFaktura'
    }
  })
  registerPdfFonts(doc)

  const pageWidth = doc.page.width
  const left = 50
  const right = pageWidth - 50
  let y = 46

  const logo = settings.company.logoDataUrl ? dataUrlToBuffer(settings.company.logoDataUrl) : null
  if (logo) {
    try {
      doc.image(logo, left, y, { fit: [72, 72] })
    } catch {
      // Ignore invalid logo files and continue with text-only header.
    }
  }

  const headerX = logo ? left + 86 : left
  doc.font(PDF_FONT_BOLD).fontSize(16).fillColor('#1f2a2e')
  doc.text(settings.company.companyName || 'OpenFaktura', headerX, y, { width: 280 })
  doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70')
  const senderLines = [
    settings.company.legalForm,
    settings.company.street,
    [settings.company.zip, settings.company.city].filter(Boolean).join(' '),
    settings.company.country,
    settings.company.email,
    settings.company.phone,
    settings.company.vatNumber ? td(locale, 'pdf.vatNumber', { number: settings.company.vatNumber }) : ''
  ].filter(Boolean)
  doc.text(senderLines.join(' · '), headerX, y + 22, { width: right - headerX })

  y = 130
  doc.font(PDF_FONT_BOLD).fontSize(20).fillColor('#1f2a2e')
  doc.text(typeLabel, left, y)
  doc.font(PDF_FONT).fontSize(11).fillColor('#5d6b70')
  doc.text(invoice.invoiceNumber, left, y + 26)

  const metaX = 340
  const meta = [
    [td(locale, 'pdf.date'), formatDocumentDate(invoice.issueDate, locale)],
    [td(locale, 'pdf.due'), formatDocumentDate(invoice.dueDate, locale)],
    invoice.orderNumber ? [td(locale, 'pdf.order'), invoice.orderNumber] : null,
    invoice.relatedInvoiceNumber ? [td(locale, 'pdf.related'), invoice.relatedInvoiceNumber] : null,
    [td(locale, 'pdf.currency'), invoice.currency]
  ].filter((row): row is [string, string] => Boolean(row))

  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 70 })
    doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 74, rowY, { width: 130 })
  })

  y = 200
  const billingLines = [
    invoice.billingName,
    invoice.billingStreet,
    [invoice.billingZip, invoice.billingCity].filter(Boolean).join(' '),
    invoice.billingCountry
  ]
  const billingBottom = drawAddressBlock(doc, td(locale, 'pdf.billingAddress'), billingLines, left, y)

  const hasSite = Boolean(invoice.siteStreet || invoice.siteZip || invoice.siteCity || invoice.siteNotes)
  let siteBottom = y
  if (hasSite) {
    siteBottom = drawAddressBlock(
      doc,
      td(locale, 'pdf.siteAddress'),
      [
        invoice.siteStreet,
        [invoice.siteZip, invoice.siteCity].filter(Boolean).join(' '),
        invoice.siteNotes
      ],
      320,
      y
    )
  }

  y = Math.max(billingBottom, siteBottom) + 18
  const columns = [
    { label: td(locale, 'pdf.position'), x: left, width: 28 },
    { label: td(locale, 'pdf.description'), x: left + 30, width: 210 },
    { label: td(locale, 'pdf.quantity'), x: left + 244, width: 50 },
    { label: td(locale, 'pdf.unit'), x: left + 296, width: 58 },
    { label: td(locale, 'pdf.price'), x: left + 356, width: 70 },
    { label: td(locale, 'pdf.amount'), x: left + 428, width: 67 }
  ]

  doc.rect(left, y, right - left, 18).fill('#efeae0')
  doc.fillColor('#1f2a2e').font(PDF_FONT_BOLD).fontSize(8)
  columns.forEach((column) => {
    doc.text(column.label, column.x, y + 5, { width: column.width })
  })
  y += 22

  const totals = calculateDocumentTotals(
    invoice.items.map((item) => ({
      itemType: item.itemType,
      catalogItemId: item.catalogItemId,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      vatRate: item.vatRate
    })),
    {
      vatMode: invoice.vatMode,
      currency: invoice.currency,
      roundFiveRappen: settings.bank.roundFiveRappen
    }
  )

  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  invoice.items.forEach((item, index) => {
    if (y > 700) {
      doc.addPage()
      y = 50
    }
    const lineNet = item.itemType === 'text' && item.unitPrice === 0 ? 0 : item.quantity * item.unitPrice
    const rowHeight = Math.max(16, doc.heightOfString(item.description, { width: 206 }) + 4)
    doc.text(String(index + 1), columns[0].x, y, { width: columns[0].width })
    doc.text(item.description, columns[1].x, y, { width: columns[1].width })
    doc.text(
      item.itemType === 'text' && item.quantity === 0 ? '' : formatQuantity(item.quantity, item.unit),
      columns[2].x,
      y,
      {
        width: columns[2].width
      }
    )
    doc.text(item.unit, columns[3].x, y, { width: columns[3].width })
    doc.text(item.unitPrice ? formatMoney(item.unitPrice, invoice.currency) : '', columns[4].x, y, {
      width: columns[4].width
    })
    doc.text(lineNet ? formatMoney(lineNet, invoice.currency) : '', columns[5].x, y, {
      width: columns[5].width,
      align: 'right'
    })
    y += rowHeight
  })

  y += 10
  doc.moveTo(left, y).lineTo(right, y).strokeColor('#e4ddd0').stroke()
  y += 12

  const summaryX = 340
  const addSummary = (label: string, value: string, bold = false) => {
    doc.font(bold ? PDF_FONT_BOLD : PDF_FONT).fontSize(10).fillColor('#1f2a2e')
    doc.text(label, summaryX, y, { width: 90 })
    doc.text(value, summaryX + 90, y, { width: 115, align: 'right' })
    y += 14
  }

  addSummary(td(locale, 'pdf.subtotal'), formatMoney(invoice.subtotal, invoice.currency))
  if (invoice.vatMode === 'not_vat_liable') {
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70')
    doc.text(td(locale, 'pdf.vatNotLiable'), left, y, {
      width: 270
    })
    y += 16
  } else {
    totals.vatByRate.forEach((bucket) => {
      addSummary(td(locale, 'pdf.vatLine', { rate: bucket.rate.toFixed(1) }), formatMoney(bucket.vat, invoice.currency))
    })
    addSummary(td(locale, 'pdf.vatTotal'), formatMoney(invoice.vatTotal, invoice.currency))
  }
  addSummary(td(locale, 'pdf.total'), formatMoney(invoice.grandTotal, invoice.currency), true)

  y += 10
  const termsDays = settings.bank.defaultPaymentTermsDays || 30
  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  doc.text(
    td(locale, 'pdf.paymentTerms', { days: termsDays, date: formatDocumentDate(invoice.dueDate, locale) }),
    left,
    y,
    { width: right - left }
  )
  y += 16

  const qrReady = getQrBillReadiness(settings)
  if (!settings.features.qr_bill || invoice.documentType === 'credit_note') {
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

  if (invoice.notes) {
    doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e').text(invoice.notes, left, y, {
      width: right - left
    })
    y += 20
  }

  if (settings.company.footerText) {
    doc.font(PDF_FONT).fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
      width: right - left
    })
  }

  if (settings.features.qr_bill && qrReady.ready && invoice.documentType !== 'credit_note') {
    attachQrBill(doc, invoice, settings, locale)
  }

  return collectPdf(doc)
}

export function defaultInvoicePdfName(invoice: Invoice): string {
  const locale = invoice.documentLanguage
  const prefix =
    invoice.documentType === 'credit_note'
      ? td(locale, 'pdf.creditNoteFilename')
      : invoice.documentType === 'partial_invoice'
        ? td(locale, 'pdf.partialInvoiceFilename')
        : td(locale, 'pdf.invoiceFilename')
  return `${prefix}-${invoice.invoiceNumber}.pdf`
}
