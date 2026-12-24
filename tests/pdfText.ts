import { inflateSync } from 'node:zlib'

export function extractPdfText(pdf: Buffer): string {
  const raw = pdf.toString('latin1')
  const chunks = [raw, decodePdfHexStrings(raw)]
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let match: RegExpExecArray | null

  while ((match = streamPattern.exec(raw))) {
    const payload = Buffer.from(match[1], 'latin1')
    try {
      const inflated = inflateSync(payload).toString('latin1')
      chunks.push(inflated, decodePdfHexStrings(inflated), decodePdfLiteralStrings(inflated))
    } catch {
      const literal = payload.toString('latin1')
      chunks.push(literal, decodePdfHexStrings(literal), decodePdfLiteralStrings(literal))
    }
  }

  return chunks.join('\n')
}

function decodePdfHexStrings(content: string): string {
  return content.replace(/<([0-9A-Fa-f]+)>/g, (_all, hex: string) => {
    if (hex.length % 2 !== 0) {
      return ''
    }
    return Buffer.from(hex, 'hex').toString('latin1')
  })
}

function decodePdfLiteralStrings(content: string): string {
  return content.replace(/\((?:\\.|[^\\)])*\)/g, (literal) =>
    literal
      .slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
  )
}
