import type { UploadLimits } from '../config.js'
import { ApiError } from '../errors.js'
import type { SubmissionRepository } from '../repositories/submissions.js'
import { validateFeedback, validateTaskApplication } from '../validation/schemas.js'
import { readMultipart } from './multipart.js'

async function databaseOperation<T>(run: () => Promise<T>) {
  try {
    return await run()
  } catch {
    throw new ApiError(
      503,
      'DATABASE_UNAVAILABLE',
      'Хранилище временно недоступно. Повторите позже.',
    )
  }
}

export function createSubmissionService(repository: SubmissionRepository, limits: UploadLimits) {
  return {
    checkHealth: () => databaseOperation(() => repository.checkHealth()),

    async submitFeedback(body: unknown, contentType: string) {
      const { payload, attachments } = await readMultipart(body, contentType, limits)
      const validation = validateFeedback(payload)
      if (!validation.ok) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Проверьте поля формы.', validation.fieldErrors)
      }
      return databaseOperation(() => repository.saveFeedback(validation.data, attachments))
    },

    async submitTaskApplication(body: unknown, contentType: string) {
      const { payload, attachments } = await readMultipart(body, contentType, limits)
      const validation = validateTaskApplication(payload)
      if (!validation.ok) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Проверьте поля формы.', validation.fieldErrors)
      }
      return databaseOperation(() => repository.saveTaskApplication(validation.data, attachments))
    },
  }
}

export type SubmissionService = ReturnType<typeof createSubmissionService>
