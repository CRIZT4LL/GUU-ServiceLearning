import type { FastifyError, FastifyInstance } from 'fastify'

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message)
  }
}

function errorResponse(error: FastifyError | ApiError, adminRequest: boolean) {
  if (error instanceof ApiError) return error

  switch (error.statusCode) {
    case 400:
      return new ApiError(400, 'INVALID_REQUEST', 'Проверьте формат запроса.')
    case 413:
      return new ApiError(
        413,
        'PAYLOAD_TOO_LARGE',
        'Запрос превышает допустимый размер.',
        adminRequest ? undefined : { attachments: 'Уменьшите суммарный размер вложений.' },
      )
    case 415:
      return new ApiError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        adminRequest
          ? 'Передайте данные как application/json.'
          : 'Передайте данные как multipart/form-data.',
      )
    case 429:
      return new ApiError(429, 'RATE_LIMITED', 'Слишком много попыток. Повторите позже.')
    default:
      return new ApiError(500, 'INTERNAL_ERROR', 'Не удалось обработать запрос.')
  }
}

export function registerErrors(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError | ApiError, request, reply) => {
    const response = errorResponse(error, request.url.startsWith('/api/v1/admin/'))
    if (response.statusCode >= 500) request.log.error({ code: response.code }, 'API request failed')
    return reply.code(response.statusCode).send({
      code: response.code,
      message: response.message,
      ...(response.fieldErrors ? { fieldErrors: response.fieldErrors } : {}),
    })
  })

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({
      code: 'NOT_FOUND',
      message: 'Маршрут не найден.',
    }),
  )
}
