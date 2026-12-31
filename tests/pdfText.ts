import { inflateSync } from 'node:zlib'

interface PdfObject {
  id: number
  dict: string
  stream?: Buffer
}

export function extractPdfText(pdf: Buffer): string {
  const objects = parsePdfObjects(pdf)
  const fontCmaps = buildFontCmaps(objects)
  const chunks: string[] = []

  for (const object of objects.values()) {
    if (!object.stream) {
      continue
    }
    const content = decodeStream(object).toString('latin1')
    chunks.push(decodePdfLiteralStrings(content))
    if (content.includes('BT') || content.includes('Tj') || content.includes('TJ')) {
      chunks.push(decodeContentStream(content, fontCmaps))
    }
  }

  return chunks.join('\n')
}

function parsePdfObjects(pdf: Buffer): Map<number, PdfObject> {
  const raw = pdf.toString('latin1')
  const objects = new Map<number, PdfObject>()
  const header = /(\d+)\s+0\s+obj/g
  let match: RegExpExecArray | null

  while ((match = header.exec(raw))) {
    const id = Number(match[1])
    const bodyStart = match.index + match[0].length
    const endObj = raw.indexOf('endobj', bodyStart)
    if (endObj < 0) {
      break
    }
    const body = raw.slice(bodyStart, endObj)
    const streamToken = body.search(/stream\r?\n/)
    if (streamToken >= 0) {
      const dict = body.slice(0, streamToken)
      const streamKeyword = body.slice(streamToken).match(/^stream\r?\n/)?.[0] ?? 'stream\n'
      const dataStart = bodyStart + streamToken + streamKeyword.length
      const length = resolveLength(dict, raw)
      const stream =
        length != null
          ? pdf.subarray(dataStart, dataStart + length)
          : pdf.subarray(dataStart, raw.indexOf('endstream', dataStart))
      objects.set(id, { id, dict, stream })
    } else {
      objects.set(id, { id, dict: body })
    }
    header.lastIndex = endObj + 6
  }

  return objects
}

function resolveLength(dict: string, raw: string): number | null {
  const direct = /\/Length\s+(\d+)(?!\s+0\s+R)/.exec(dict)
  if (direct) {
    return Number(direct[1])
  }
  const indirect = /\/Length\s+(\d+)\s+0\s+R/.exec(dict)
  if (!indirect) {
    return null
  }
  const object = new RegExp(`${indirect[1]}\\s+0\\s+obj\\s+(\\d+)`).exec(raw)
  return object ? Number(object[1]) : null
}

function decodeStream(object: PdfObject): Buffer {
  if (!object.stream) {
    return Buffer.alloc(0)
  }
  if (/\/Filter\s*\/FlateDecode/.test(object.dict) || /\/Filter\s*\[\s*\/FlateDecode\s*\]/.test(object.dict)) {
    try {
      return inflateSync(object.stream)
    } catch {
      return object.stream
    }
  }
  return object.stream
}

function buildFontCmaps(objects: Map<number, PdfObject>): Map<string, Map<string, string>> {
  const fontObjectCmaps = new Map<number, Map<string, string>>()
  for (const object of objects.values()) {
    const toUnicode = /\/ToUnicode\s+(\d+)\s+0\s+R/.exec(object.dict)
    if (!toUnicode) {
      continue
    }
    const cmapObject = objects.get(Number(toUnicode[1]))
    if (!cmapObject?.stream) {
      continue
    }
    fontObjectCmaps.set(object.id, parseToUnicodeMap(decodeStream(cmapObject).toString('latin1')))
  }

  const named = new Map<string, Map<string, string>>()
  for (const object of objects.values()) {
    for (const fontDict of object.dict.match(/\/Font\s*<<[\s\S]*?>>/g) ?? []) {
      for (const entry of fontDict.matchAll(/\/([A-Za-z0-9]+)\s+(\d+)\s+0\s+R/g)) {
        const cmap = fontObjectCmaps.get(Number(entry[2]))
        if (cmap) {
          named.set(entry[1], cmap)
        }
      }
    }
  }

  if (named.size === 0) {
    const merged = new Map<string, string>()
    for (const cmap of fontObjectCmaps.values()) {
      for (const [key, value] of cmap) {
        if (!merged.has(key)) {
          merged.set(key, value)
        }
      }
    }
    named.set('*', merged)
  }

  return named
}

function parseToUnicodeMap(content: string): Map<string, string> {
  const cmap = new Map<string, string>()

  for (const block of content.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? []) {
    for (const pair of block.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      cmap.set(pair[1].toUpperCase(), hexToUnicode(pair[2]))
    }
  }

  for (const block of content.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? []) {
    const rangePattern =
      /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([\s\S]*?)\])/g
    for (const range of block.matchAll(rangePattern)) {
      const start = Number.parseInt(range[1], 16)
      const end = Number.parseInt(range[2], 16)
      const width = range[1].length
      if (range[3]) {
        let code = Number.parseInt(range[3], 16)
        for (let value = start; value <= end; value += 1) {
          cmap.set(value.toString(16).toUpperCase().padStart(width, '0'), String.fromCodePoint(code))
          code += 1
        }
        continue
      }
      const destinations = [...(range[4] ?? '').matchAll(/<([0-9A-Fa-f]+)>/g)]
      for (let offset = 0; offset <= end - start; offset += 1) {
        const destination = destinations[offset]?.[1]
        if (!destination) {
          break
        }
        cmap.set((start + offset).toString(16).toUpperCase().padStart(width, '0'), hexToUnicode(destination))
      }
    }
  }

  return cmap
}

function hexToUnicode(hex: string): string {
  const chars: string[] = []
  for (let index = 0; index < hex.length; index += 4) {
    chars.push(String.fromCodePoint(Number.parseInt(hex.slice(index, index + 4), 16)))
  }
  return chars.join('')
}

function decodeContentStream(content: string, fontCmaps: Map<string, Map<string, string>>): string {
  const parts: string[] = []
  let currentFont = [...fontCmaps.keys()][0] ?? '*'
  const tokenPattern =
    /\/([A-Za-z0-9]+)\s+[\d.]+\s+Tf|\[(.*?)\]\s*TJ|<([0-9A-Fa-f]+)>\s*Tj|\((?:\\.|[^\\)])*\)\s*Tj/g
  let match: RegExpExecArray | null

  while ((match = tokenPattern.exec(content))) {
    if (match[1]) {
      currentFont = match[1]
      continue
    }
    const cmap = fontCmaps.get(currentFont) ?? fontCmaps.get('*') ?? new Map()
    if (match[2] != null) {
      parts.push(decodeTjArray(match[2], cmap))
      continue
    }
    if (match[3]) {
      parts.push(decodeHexGlyphs(match[3], cmap))
      continue
    }
    parts.push(decodePdfLiteralStrings(match[0]))
  }

  return parts.join('')
}

function decodeTjArray(arrayBody: string, cmap: Map<string, string>): string {
  const chars: string[] = []
  for (const part of arrayBody.matchAll(/<([0-9A-Fa-f]+)>|\((?:\\.|[^\\)])*\)/g)) {
    if (part[1]) {
      chars.push(decodeHexGlyphs(part[1], cmap))
    } else {
      chars.push(decodePdfLiteralStrings(part[0]))
    }
  }
  return chars.join('')
}

function decodeHexGlyphs(hex: string, cmap: Map<string, string>): string {
  if (cmap.size === 0) {
    return Buffer.from(hex, 'hex').toString('latin1')
  }
  const width = [...cmap.keys()][0]?.length ?? 4
  const chars: string[] = []
  for (let index = 0; index < hex.length; index += width) {
    chars.push(cmap.get(hex.slice(index, index + width).toUpperCase()) ?? '')
  }
  return chars.join('')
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
