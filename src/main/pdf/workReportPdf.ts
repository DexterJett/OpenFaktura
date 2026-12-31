import PDFDocument from 'pdfkit'
import { formatQuantity } from '../../shared/domain/quantity'
import { formatDocumentDate, td } from '../../shared/i18n/document'
import { type AppSettings, type WorkReport } from '../../shared/types'
import { collectPdf, drawAddressBlock, drawCompanyHeader, PDF_FONT, PDF_FONT_BOLD, registerPdfFonts } from './pdfCommon'


export async function generateWorkReportPdf(report: WorkReport, settings: AppSettings): Promise<Buffer> {
  const locale = report.documentLanguage
  const kindLabel = td(locale, `labels.workReportKind.${report.documentKind}`)
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${kindLabel} ${report.reportNumber}`,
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
  doc.text(kindLabel, left, y)
  doc.font(PDF_FONT).fontSize(11).fillColor('#5d6b70')
  doc.text(report.reportNumber, left, y + 26)

  const metaX = 340
  const meta = [
    [td(locale, 'pdf.date'), formatDocumentDate(report.serviceDate, locale)],
    report.orderNumber ? [td(locale, 'pdf.order'), report.orderNumber] : null,
    [td(locale, 'pdf.status'), td(locale, `labels.workReportStatus.${report.status}`)]
  ].filter((row): row is [string, string] => Boolean(row))

  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 70 })
    doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 74, rowY, { width: 130 })
  })

  y = 200
  const billingBottom = drawAddressBlock(
    doc,
    td(locale, 'pdf.customer'),
    [
      report.billingName,
      report.billingStreet,
      [report.billingZip, report.billingCity].filter(Boolean).join(' '),
      report.billingCountry
    ],
    left,
    y
  )

  const hasSite = Boolean(report.siteStreet || report.siteZip || report.siteCity || report.siteNotes)
  let siteBottom = y
  if (hasSite) {
    siteBottom = drawAddressBlock(
      doc,
      td(locale, 'pdf.siteAddress'),
      [report.siteStreet, [report.siteZip, report.siteCity].filter(Boolean).join(' '), report.siteNotes],
      320,
      y
    )
  }

  y = Math.max(billingBottom, siteBottom) + 16
  doc.font(PDF_FONT_BOLD).fontSize(12).fillColor('#1f2a2e').text(report.title, left, y, {
    width: right - left
  })
  y += 20

  if (report.summary) {
    doc.font(PDF_FONT).fontSize(10).fillColor('#1f2a2e').text(report.summary, left, y, {
      width: right - left
    })
    y += doc.heightOfString(report.summary, { width: right - left }) + 12
  }

  const columns = [
    { label: td(locale, 'pdf.position'), x: left, width: 36 },
    { label: td(locale, 'pdf.workOrMaterial'), x: left + 40, width: 310 },
    { label: td(locale, 'pdf.quantity'), x: left + 356, width: 70 },
    { label: td(locale, 'pdf.unit'), x: left + 430, width: 65 }
  ]

  doc.rect(left, y, right - left, 18).fill('#efeae0')
  doc.fillColor('#1f2a2e').font(PDF_FONT_BOLD).fontSize(8)
  columns.forEach((column) => {
    doc.text(column.label, column.x, y + 5, { width: column.width })
  })
  y += 22

  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  report.items.forEach((item, index) => {
    if (y > 680) {
      doc.addPage()
      y = 50
    }
    const rowHeight = Math.max(16, doc.heightOfString(item.description, { width: 306 }) + 4)
    doc.text(String(index + 1), columns[0].x, y, { width: columns[0].width })
    doc.text(item.description, columns[1].x, y, { width: columns[1].width })
    doc.text(formatQuantity(item.quantity, item.unit), columns[2].x, y, { width: columns[2].width })
    doc.text(item.unit, columns[3].x, y, { width: columns[3].width })
    y += rowHeight
  })

  y += 12
  doc.moveTo(left, y).lineTo(right, y).strokeColor('#e4ddd0').stroke()
  y += 14

  if (report.notes) {
    doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e').text(report.notes, left, y, {
      width: right - left
    })
    y += doc.heightOfString(report.notes, { width: right - left }) + 16
  }

  if (y > 640) {
    doc.addPage()
    y = 50
  }

  y += 18
  const signWidth = 220
  doc.font(PDF_FONT).fontSize(9).fillColor('#5d6b70')
  doc.text(td(locale, 'pdf.signCustomer'), left, y, { width: signWidth })
  doc.text(td(locale, 'pdf.signStaff'), left + 270, y, { width: signWidth })
  y += 36
  doc.moveTo(left, y).lineTo(left + signWidth, y).strokeColor('#1f2a2e').stroke()
  doc.moveTo(left + 270, y).lineTo(left + 270 + signWidth, y).stroke()
  y += 8
  doc.font(PDF_FONT).fontSize(9).fillColor('#1f2a2e')
  if (report.signedByCustomer) {
    doc.text(report.signedByCustomer, left, y, { width: signWidth })
  }
  if (report.signedByStaff) {
    doc.text(report.signedByStaff, left + 270, y, { width: signWidth })
  }

  y += 28
  if (settings.company.footerText) {
    doc.font(PDF_FONT).fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
      width: right - left
    })
  }

  return collectPdf(doc)
}

export function defaultWorkReportPdfName(report: WorkReport): string {
  const prefix =
    report.documentKind === 'delivery_note'
      ? td(report.documentLanguage, 'pdf.deliveryNoteFilename')
      : td(report.documentLanguage, 'pdf.workReportFilename')
  return `${prefix}-${report.reportNumber}.pdf`
}
