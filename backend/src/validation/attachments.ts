import { randomUUID } from 'node:crypto'
import { crc32 } from 'node:zlib'

export const allowedAttachmentMediaTypes = ['application/pdf', 'image/png', 'image/jpeg'] as const
type AttachmentMediaType = (typeof allowedAttachmentMediaTypes)[number]

interface IncomingAttachment {
  filename: string
  mimetype: string
  bytes: Buffer
}

export interface ValidatedAttachment {
  originalName: string
  storageName: string
  mediaType: AttachmentMediaType
  bytes: Buffer
}

type AttachmentResult =
  { ok: true; attachment: ValidatedAttachment } | { ok: false; message: string }

const extensions: Record<AttachmentMediaType, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
}
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')
const jpegFrameMarkers = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
])

function isPdf(bytes: Buffer) {
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(bytes.toString('latin1', 0, 10))) return false

  const tailOffset = Math.max(0, bytes.length - 4_096)
  const tail = bytes.toString('latin1', tailOffset)
  const trailer = /startxref[ \t\r\n\f]+([0-9]+)[ \t\r\n\f]+%%EOF[ \t\r\n\f]*$/.exec(tail)
  if (!trailer) return false

  const xrefOffset = Number(trailer[1])
  const trailerOffset = tailOffset + trailer.index
  if (!Number.isSafeInteger(xrefOffset) || xrefOffset < 9 || xrefOffset >= trailerOffset)
    return false

  const crossReference = bytes.toString(
    'latin1',
    xrefOffset,
    Math.min(trailerOffset, xrefOffset + 4_096),
  )
  return (
    /^xref[ \t\r\n]+\d+[ \t]+\d+[ \t]*[\r\n]/.test(crossReference) ||
    (/^\d+[ \t\r\n]+\d+[ \t\r\n]+obj\b/.test(crossReference) &&
      /\/Type[ \t\r\n]*\/XRef\b/.test(crossReference))
  )
}

function isPng(bytes: Buffer) {
  if (!bytes.subarray(0, pngSignature.length).equals(pngSignature)) return false

  let hasImageData = false
  let offset = pngSignature.length
  while (offset + 12 <= bytes.length) {
    const dataLength = bytes.readUInt32BE(offset)
    const dataStart = offset + 8
    const dataEnd = dataStart + dataLength
    if (dataEnd + 4 > bytes.length) return false

    const type = bytes.toString('latin1', offset + 4, dataStart)
    if (!/^[A-Za-z]{4}$/.test(type)) return false
    if (crc32(bytes.subarray(offset + 4, dataEnd)) !== bytes.readUInt32BE(dataEnd)) return false

    if (offset === pngSignature.length) {
      if (type !== 'IHDR' || dataLength !== 13) return false
      const width = bytes.readUInt32BE(dataStart)
      const height = bytes.readUInt32BE(dataStart + 4)
      if (width < 1 || height < 1 || width > 0x7fffffff || height > 0x7fffffff) return false
      const [compression, filter, interlace] = bytes.subarray(dataStart + 10, dataStart + 13)
      if (compression !== 0 || filter !== 0 || (interlace !== 0 && interlace !== 1)) return false
    } else if (type === 'IHDR') {
      return false
    }

    if (type === 'IDAT' && dataLength > 0) hasImageData = true
    if (type === 'IEND') return hasImageData && dataLength === 0 && dataEnd + 4 === bytes.length
    offset = dataEnd + 4
  }
  return false
}

function isJpeg(bytes: Buffer) {
  if (bytes.length < 16 || bytes.readUInt16BE(0) !== 0xffd8) return false

  const endMarkerOffset = bytes.length - 2
  if (bytes.readUInt16BE(endMarkerOffset) !== 0xffd9) return false

  let hasFrame = false
  let offset = 2
  while (offset < endMarkerOffset) {
    if (bytes[offset] !== 0xff) return false
    while (bytes[offset] === 0xff) offset += 1
    const marker = bytes[offset]
    offset += 1
    if (offset + 2 > endMarkerOffset || marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9))
      return false

    const length = bytes.readUInt16BE(offset)
    const segmentEnd = offset + length
    if (length < 2 || segmentEnd > endMarkerOffset) return false

    if (jpegFrameMarkers.has(marker)) {
      if (length < 8) return false
      const height = bytes.readUInt16BE(offset + 3)
      const width = bytes.readUInt16BE(offset + 5)
      const components = bytes[offset + 7]
      if (width === 0 || height === 0 || components === 0 || length !== 8 + components * 3)
        return false
      hasFrame = true
    }
    if (marker === 0xda) {
      if (length < 8 || segmentEnd >= endMarkerOffset) return false
      const components = bytes[offset + 2]
      return hasFrame && components > 0 && length === 6 + components * 2
    }
    offset = segmentEnd
  }
  return false
}

function detectMediaType(bytes: Buffer): AttachmentMediaType | undefined {
  if (isPdf(bytes)) return 'application/pdf'
  if (isPng(bytes)) return 'image/png'
  if (isJpeg(bytes)) return 'image/jpeg'
}

function safeOriginalName(filename: string, extension: string) {
  const basename = filename
    .split(/[\\/]/)
    .at(-1)
    ?.normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
  if (!basename || basename === '.' || basename === '..') return 'attachment.' + extension
  return Array.from(basename).slice(0, 255).join('')
}

export function validateAttachment(
  input: IncomingAttachment,
  allowedMediaTypes: readonly string[],
): AttachmentResult {
  const mediaType = detectMediaType(input.bytes)
  if (!mediaType || !allowedMediaTypes.includes(mediaType)) {
    return { ok: false, message: 'Формат файла не поддерживается или файл повреждён.' }
  }

  const declaredType = input.mimetype.trim().toLowerCase()
  if (declaredType && declaredType !== 'application/octet-stream' && declaredType !== mediaType) {
    return { ok: false, message: 'Тип файла не соответствует его содержимому.' }
  }

  const extension = extensions[mediaType]
  return {
    ok: true,
    attachment: {
      originalName: safeOriginalName(input.filename, extension),
      storageName: randomUUID() + '.' + extension,
      mediaType,
      bytes: input.bytes,
    },
  }
}
