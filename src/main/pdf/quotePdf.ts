import PDFDocument from 'pdfkit'
import { calculateDocumentTotals } from '../../shared/domain/documents'
import { formatMoney } from '../../shared/domain/money'
import { formatQuantity } from '../../shared/domain/quantity'
import { formatDocumentDate, td } from '../../shared/i18n/document'
import type { AppSettings, Quote } from '../../shared/types'
import { collectPdf, drawAddressBlock, drawCompanyHeader, PDF_FONT, PDF_FONT_BOLD, registerPdfFonts } from './pdfCommon'


export async function generateQuotePdf(quote: Quote, settings: AppSettings): Promise<Buffer> {
  const locale = quote.documentLanguage
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${td(locale, 'pdf.quoteFilename')} ${quote.quoteNumber}`,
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
  doc.text(td(locale, 'pdf.quoteTitle'), left, y)
  doc.font(PDF_FONT).fontSize(11).fillColor('#5d6b70')
  doc.text(quote.quoteNumber, left, y + 26)

  const metaX = 340
  const meta = [
    [td(locale, 'pdf.date'), formatDocumentDate(quote.issueDate, locale)],
    [td(locale, 'pdf.validUntil'), formatDocumentDate(quote.validUntil, locale)],
    [td(locale, 'pdf.currency'), quote.currency]
  ]
  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 70 })
    doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 74, rowY, { width: 130 })
  })

  y = 200
  const billingBottom = drawAddressBlock(
    doc,
    td(locale, 'pdf.quoteAddress'),
    [
      quote.billingName,
      quote.billingStreet,
      [quote.billingZip, quote.billingCity].filter(Boolean).join(' '),
      quote.billingCountry
    ],
    left,
    y
  )

  const hasSite = Boolean(quote.siteStreet || quote.siteZip || quote.siteCity || quote.siteNotes)
  let siteBottom = y
  if (hasSite) {
    siteBottom = drawAddressBlock(
      doc,
      td(locale, 'pdf.siteAddress'),
      [quote.siteStreet, [quote.siteZip, quote.siteCity].filter(Boolean).join(' '), quote.siteNotes],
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
    quote.items.map((item) => ({
      itemType: item.itemType,
      catalogItemId: item.catalogItemId,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      vatRate: item.vatRate
    })),
    {
      vatMode: quote.vatMode,
      currency: quote.currency,
      roundFiveRappen: settings.bank.roundFiveRappen
    }
  )

  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  quote.items.forEach((item, index) => {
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
    doc.text(item.unitPrice ? formatMoney(item.unitPrice, quote.currency) : '', columns[4].x, y, {
      width: columns[4].width
    })
    doc.text(lineNet ? formatMoney(lineNet, quote.currency) : '', columns[5].x, y, {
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

  addSummary(td(locale, 'pdf.subtotal'), formatMoney(quote.subtotal, quote.currency))
  if (quote.vatMode === 'not_vat_liable') {
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70')
    doc.text(td(locale, 'pdf.vatNotLiable'), left, y, {
      width: 270
    })
    y += 16
  } else {
    totals.vatByRate.forEach((bucket) => {
      addSummary(td(locale, 'pdf.vatLine', { rate: bucket.rate.toFixed(1) }), formatMoney(bucket.vat, quote.currency))
    })
    addSummary(td(locale, 'pdf.vatTotal'), formatMoney(quote.vatTotal, quote.currency))
  }
  addSummary(td(locale, 'pdf.total'), formatMoney(quote.grandTotal, quote.currency), true)

  y += 10
  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  doc.text(td(locale, 'pdf.quoteValidUntil', { date: formatDocumentDate(quote.validUntil, locale) }), left, y, {
    width: right - left
  })
  y += 16

  if (quote.notes) {
    doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e').text(quote.notes, left, y, {
      width: right - left
    })
    y += 20
  }

  if (settings.company.footerText) {
    doc.font(PDF_FONT).fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
      width: right - left
    })
  }

  return collectPdf(doc)
}

export function defaultQuotePdfName(quote: Quote): string {
  return `${td(quote.documentLanguage, 'pdf.quoteFilename')}-${quote.quoteNumber}.pdf`
}
