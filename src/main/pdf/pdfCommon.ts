import type { AppSettings } from '../../shared/types'
import { getQrBillReadiness, normalizeCountryCode, preferredQrAccount } from '../../shared/domain/qrBill'
import { SwissQRBill } from 'swissqrbill/pdf'

export function dataUrlToBuffer(dataUrl: string): Buffer | null {
  const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(dataUrl)
  if (!match) {
    return null
  }
  return Buffer.from(match[2], 'base64')
}

export function collectPdf(doc: PDFKit.PDFDocument): Promise<Buffer> {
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

export function drawAddressBlock(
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

export function drawCompanyHeader(doc: PDFKit.PDFDocument, settings: AppSettings): void {
  const pageWidth = doc.page.width
  const left = 50
  const right = pageWidth - 50
  const y = 46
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
}

export function attachQrPaymentSlip(
  doc: PDFKit.PDFDocument,
  settings: AppSettings,
  payment: {
    amount: number
    currency: 'CHF' | 'EUR'
    billingName: string
    billingStreet: string
    billingZip: string
    billingCity: string
    billingCountry: string
    reference: string
    message: string
  }
): void {
  const readiness = getQrBillReadiness(settings)
  if (!readiness.enabled) {
    return
  }
  if (!readiness.ready) {
    throw new Error(readiness.message)
  }

  const account = preferredQrAccount(settings)
  const debtorComplete =
    payment.billingName && payment.billingStreet && payment.billingZip && payment.billingCity

  const qrBill = new SwissQRBill(
    {
      amount: payment.amount,
      currency: payment.currency,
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
            name: payment.billingName,
            address: payment.billingStreet,
            zip: payment.billingZip,
            city: payment.billingCity,
            country: normalizeCountryCode(payment.billingCountry, 'LI')
          }
        : undefined,
      reference: payment.reference || undefined,
      message: payment.message
    },
    { language: 'DE' }
  )
  qrBill.attachTo(doc)
}
