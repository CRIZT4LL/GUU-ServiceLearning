import type { FastifyInstance, FastifyRequest, onRequestAsyncHookHandler } from 'fastify'
import type { Pool } from 'pg'
import { createAdminSubmissionController } from './controller.js'
import type { AttachmentParams, SubmissionParams } from './controller.js'
import { createAdminSubmissionRepository } from './repository.js'
import { createAdminSubmissionService } from './service.js'

interface AdminGuards {
  requireSession: onRequestAsyncHookHandler
  requireCsrf: onRequestAsyncHookHandler
  getActor(request: FastifyRequest): { id: string; username: string }
}

export function registerAdminSubmissionRoutes(
  app: FastifyInstance,
  pool: Pool,
  { requireSession, requireCsrf, getActor }: AdminGuards,
) {
  const service = createAdminSubmissionService(createAdminSubmissionRepository(pool))
  const controller = createAdminSubmissionController(service, getActor)
  const auth = { onRequest: requireSession }
  const prefix = '/api/v1/admin'

  app.get(prefix + '/stats', auth, controller.stats)
  app.get(prefix + '/submissions', auth, controller.list)
  app.get<{ Params: SubmissionParams }>(prefix + '/submissions/:id', auth, controller.detail)
  app.get<{ Params: SubmissionParams }>(
    prefix + '/submissions/:id/history',
    auth,
    controller.history,
  )
  app.get<{ Params: AttachmentParams }>(
    prefix + '/submissions/:id/attachments/:attachmentId',
    auth,
    controller.download,
  )
  app.patch<{ Params: SubmissionParams }>(
    prefix + '/submissions/:id/status',
    { onRequest: [requireSession, requireCsrf], bodyLimit: 1024 },
    controller.changeStatus,
  )
}
