import type { UploadLimits } from '../config.js'
import { ApiError } from '../errors.js'
import { validateAttachment } from '../validation/attachments.js'

async function decodeForm(body: Buffer, contentType: string) {
  try {
    return await new Response(new Uint8Array(body), {
      headers: { 'content-type': contentType },
    }).formData()
  } catch {
    throw new ApiError(400, 'INVALID_MULTIPART', 'Не удалось прочитать данные формы.')
  }
}

export async function readMultipart(body: unknown, contentType: string, limits: UploadLimits) {
  if (!/^multipart\/form-data(?:\s*;|$)/i.test(contentType)) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Передайте данные как multipart/form-data.')
  }
  if (!Buffer.isBuffer(body)) {
    throw new ApiError(400, 'INVALID_MULTIPART', 'Не удалось прочитать данные формы.')
  }

  const form = await decodeForm(body, contentType)
  for (const key of form.keys()) {
    if (key !== 'data' && key !== 'attachments') {
      throw new ApiError(400, 'INVALID_PART', 'Запрос содержит неизвестную часть формы.')
    }
  }

  const data = form.getAll('data')
  if (data.length !== 1 || typeof data[0] !== 'string') {
    throw new ApiError(
      400,
      'INVALID_DATA_PART',
      'Передайте одну текстовую часть data с объектом JSON.',
    )
  }
  if (Buffer.byteLength(data[0]) > limits.maxDataBytes) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Данные формы превышают допустимый размер.')
  }
  let payload: unknown
  try {
    payload = JSON.parse(data[0])
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Часть data содержит некорректный JSON.')
  }

  const files = form.getAll('attachments')
  if (files.length > limits.maxFiles) {
    throw new ApiError(413, 'TOO_MANY_FILES', 'Превышено допустимое количество вложений.', {
      attachments: limits.maxFiles
        ? `Можно приложить не больше ${limits.maxFiles} файлов.`
        : 'Приём вложений отключён.',
    })
  }
  const attachments = []
  for (const file of files) {
    if (typeof file === 'string') {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Проверьте вложения.', {
        attachments: 'Передайте вложение в виде файла.',
      })
    }
    if (file.size > limits.maxFileBytes) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Вложение превышает допустимый размер.', {
        attachments: `Допустимый размер файла составляет ${limits.maxFileBytes} байт.`,
      })
    }
    const result = validateAttachment(
      {
        filename: file.name,
        mimetype: file.type,
        bytes: Buffer.from(await file.arrayBuffer()),
      },
      limits.allowedMediaTypes,
    )
    if (!result.ok) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Проверьте вложения.', {
        attachments: result.message,
      })
    }
    attachments.push(result.attachment)
  }
  return { payload, attachments }
}
