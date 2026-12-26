import { ApiError } from '../../errors.js'
import { readListQuery, readStatus, readUuid } from './inputs.js'
import type { AdminSubmissionRepository } from './repository.js'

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

function found<T>(value: T | undefined, message = 'Запись не найдена.'): T {
  if (value === undefined) throw new ApiError(404, 'NOT_FOUND', message)
  return value
}

export function createAdminSubmissionService(repository: AdminSubmissionRepository) {
  return {
    stats: () => databaseOperation(() => repository.stats()),

    list(query: unknown) {
      const filters = readListQuery(query)
      return databaseOperation(() => repository.list(filters))
    },

    async detail(rawId: unknown) {
      const id = readUuid(rawId)
      return found(await databaseOperation(() => repository.detail(id)))
    },

    async history(rawId: unknown) {
      const id = readUuid(rawId)
      return found(await databaseOperation(() => repository.history(id)))
    },

    async changeStatus(rawId: unknown, body: unknown, actorId: string) {
      const id = readUuid(rawId)
      const status = readStatus(body)
      return found(await databaseOperation(() => repository.changeStatus(id, status, actorId)))
    },

    async attachment(rawId: unknown, rawAttachmentId: unknown) {
      const id = readUuid(rawId)
      const attachmentId = readUuid(rawAttachmentId)
      return found(
        await databaseOperation(() => repository.attachment(id, attachmentId)),
        'Вложение не найдено.',
      )
    },
  }
}

export type AdminSubmissionService = ReturnType<typeof createAdminSubmissionService>
