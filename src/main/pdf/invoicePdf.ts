import PDFDocument from 'pdfkit'
import { SwissQRBill } from 'swissqrbill/pdf'
import { formatDateDe } from '../../shared/domain/dates'
import { calculateDocumentTotals } from '../../shared/domain/documents'
import { formatMoney } from '../../shared/domain/money'
import { getQrBillReadiness, normalizeCountryCode, preferredQrAccount } from '../../shared/domain/qrBill'
import {
  INVOICE_DOCUMENT_TYPE_LABELS,
  type AppSettings,
  type Invoice
} from '../../shared/types'

function dataUrlToBuffer(dataUrl: string): Buffer | null {
  const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(dataUrl)
  if (!match) {
    return null
  }
  return Buffer.from(match[2], 'base64')
}

function collectPdf(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
    })
    doc.on('end', () => {
      resolve(Buffer.concat(chunks))
    })
    doc.on('error', reject)
    doc.end()
  })
}

function drawAddressBlock(
  doc: PDFKit.PDFDocument,
  title: string,
  lines: string[],
  x: number,
  y: number
): number {
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#5d6b70').text(title, x, y)
  doc.font('Helvetica').fontSize(10).fillColor('#1f2a2e')
  let cursor = y + 14
  for (const line of lines.filter(Boolean)) {
    doc.text(line, x, cursor, { width: 240 })
    cursor += 13
  }
  return cursor
}

function attachQrBill(doc: PDFKit.PDFDocument, invoice: Invoice, settings: AppSettings): void {
  if (invoice.documentType === 'credit_note') {
    return
  }
  const readiness = getQrBillReadiness(settings)
  if (!readiness.enabled) {
    return
  }
  if (!readiness.ready) {
    throw new Error(readiness.message)
  }

  const account = preferredQrAccount(settings)
  const debtorComplete =
    invoice.billingName && invoice.billingStreet && invoice.billingZip && invoice.billingCity

  const qrBill = new SwissQRBill(
    {
      amount: invoice.grandTotal,
      currency: invoice.currency,
      creditor: {
        account,
        name: settings.company.companyName,
        address: settings.company.street,
        zip: settings.company.zip,
        city: settings.company.city,
        country: normalizeCountryCode(settings.company.country)
      },
      debtor: debtorComplete
        ? {
            name: invoice.billingName,
            address: invoice.billingStreet,
            zip: invoice.billingZip,
            city: invoice.billingCity,
            country: normalizeCountryCode(invoice.billingCountry, 'LI')
          }
        : undefined,
      reference: invoice.qrReference || undefined,
      message: `${INVOICE_DOCUMENT_TYPE_LABELS[invoice.documentType]} ${invoice.invoiceNumber}`
    },
    { language: 'DE' }
  )
  qrBill.attachTo(doc)
}

export async function generateInvoicePdf(invoice: Invoice, settings: AppSettings): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `${INVOICE_DOCUMENT_TYPE_LABELS[invoice.documentType]} ${invoice.invoiceNumber}`,
      Author: settings.company.companyName || 'OpenFaktura'
    }
  })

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
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#1f2a2e')
  doc.text(settings.company.companyName || 'OpenFaktura', headerX, y, { width: 280 })
  doc.font('Helvetica').fontSize(9).fillColor('#5d6b70')
  const senderLines = [
    settings.company.legalForm,
    settings.company.street,
    [settings.company.zip, settings.company.city].filter(Boolean).join(' '),
    settings.company.country,
    settings.company.email,
    settings.company.phone,
    settings.company.vatNumber ? `MWST-Nr. ${settings.company.vatNumber}` : ''
  ].filter(Boolean)
  doc.text(senderLines.join(' · '), headerX, y + 22, { width: right - headerX })

  y = 130
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#1f2a2e')
  doc.text(INVOICE_DOCUMENT_TYPE_LABELS[invoice.documentType], left, y)
  doc.font('Helvetica').fontSize(11).fillColor('#5d6b70')
  doc.text(invoice.invoiceNumber, left, y + 26)

  const metaX = 340
  const meta = [
    ['Datum', formatDateDe(invoice.issueDate)],
    ['Fällig', formatDateDe(invoice.dueDate)],
    invoice.orderNumber ? ['Auftrag', invoice.orderNumber] : null,
    invoice.relatedInvoiceNumber ? ['Bezug', invoice.relatedInvoiceNumber] : null,
    ['Währung', invoice.currency]
  ].filter((row): row is [string, string] => Boolean(row))

  meta.forEach((row, index) => {
    const rowY = y + index * 14
    doc.font('Helvetica').fontSize(9).fillColor('#5d6b70').text(row[0], metaX, rowY, { width: 70 })
    doc.font('Helvetica').fontSize(10).fillColor('#1f2a2e').text(row[1], metaX + 74, rowY, { width: 130 })
  })

  y = 200
  const billingLines = [
    invoice.billingName,
    invoice.billingStreet,
    [invoice.billingZip, invoice.billingCity].filter(Boolean).join(' '),
    invoice.billingCountry
  ]
  const billingBottom = drawAddressBlock(doc, 'Rechnungsadresse', billingLines, left, y)

  const hasSite = Boolean(invoice.siteStreet || invoice.siteZip || invoice.siteCity || invoice.siteNotes)
  let siteBottom = y
  if (hasSite) {
    siteBottom = drawAddressBlock(
      doc,
      'Einsatz- / Objektadresse',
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
    { label: 'Pos.', x: left, width: 28 },
    { label: 'Bezeichnung', x: left + 30, width: 210 },
    { label: 'Menge', x: left + 244, width: 50 },
    { label: 'Einheit', x: left + 296, width: 58 },
    { label: 'Preis', x: left + 356, width: 70 },
    { label: 'Betrag', x: left + 428, width: 67 }
  ]

  doc.rect(left, y, right - left, 18).fill('#efeae0')
  doc.fillColor('#1f2a2e').font('Helvetica-Bold').fontSize(8)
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

  doc.font('Helvetica').fontSize(9).fillColor('#1f2a2e')
  invoice.items.forEach((item, index) => {
    if (y > 700) {
      doc.addPage()
      y = 50
    }
    const lineNet = item.itemType === 'text' && item.unitPrice === 0 ? 0 : item.quantity * item.unitPrice
    const rowHeight = Math.max(16, doc.heightOfString(item.description, { width: 206 }) + 4)
    doc.text(String(index + 1), columns[0].x, y, { width: columns[0].width })
    doc.text(item.description, columns[1].x, y, { width: columns[1].width })
    doc.text(item.itemType === 'text' && item.quantity === 0 ? '' : String(item.quantity), columns[2].x, y, {
      width: columns[2].width
    })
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
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor('#1f2a2e')
    doc.text(label, summaryX, y, { width: 90 })
    doc.text(value, summaryX + 90, y, { width: 115, align: 'right' })
    y += 14
  }

  addSummary('Zwischensumme', formatMoney(invoice.subtotal, invoice.currency))
  if (invoice.vatMode === 'not_vat_liable') {
    doc.font('Helvetica').fontSize(9).fillColor('#5d6b70')
    doc.text('Nicht MWST-pflichtig / Kleinunternehmen. Es wird keine MWST ausgewiesen.', left, y, {
      width: 270
    })
    y += 16
  } else {
    totals.vatByRate.forEach((bucket) => {
      addSummary(`MWST ${bucket.rate.toFixed(1)}%`, formatMoney(bucket.vat, invoice.currency))
    })
    addSummary('MWST total', formatMoney(invoice.vatTotal, invoice.currency))
  }
  addSummary('Total', formatMoney(invoice.grandTotal, invoice.currency), true)

  y += 10
  const termsDays = settings.bank.defaultPaymentTermsDays || 30
  doc.font('Helvetica').fontSize(9).fillColor('#1f2a2e')
  doc.text(
    `Zahlbar innert ${termsDays} Tagen, fällig am ${formatDateDe(invoice.dueDate)}.`,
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

  if (invoice.notes) {
    doc.font('Helvetica').fontSize(9).fillColor('#1f2a2e').text(invoice.notes, left, y, {
      width: right - left
    })
    y += 20
  }

  if (settings.company.footerText) {
    doc.font('Helvetica').fontSize(8).fillColor('#5d6b70').text(settings.company.footerText, left, y, {
      width: right - left
    })
  }

  if (settings.features.qr_bill && qrReady.ready && invoice.documentType !== 'credit_note') {
    attachQrBill(doc, invoice, settings)
  }

  return collectPdf(doc)
}

export function defaultInvoicePdfName(invoice: Invoice): string {
  const prefix =
    invoice.documentType === 'credit_note'
      ? 'Gutschrift'
      : invoice.documentType === 'partial_invoice'
        ? 'Teilrechnung'
        : 'Rechnung'
  return `${prefix}-${invoice.invoiceNumber}.pdf`
}
