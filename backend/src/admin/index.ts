import type { FastifyInstance } from 'fastify'
import type { Pool } from 'pg'
import type { AppConfig } from '../config.js'
import { createAdminAuth, registerAdminAuthRoutes } from './auth/index.js'
import { registerAdminSubmissionRoutes } from './submissions/routes.js'

export function registerAdminRoutes(app: FastifyInstance, pool: Pool, config: AppConfig) {
  const auth = createAdminAuth(pool, {
    allowedOrigins: config.allowedOrigins,
    cookieSecure: config.admin.cookieSecure,
    sessionTtlSeconds: config.admin.sessionTtlSeconds,
  })

  registerAdminAuthRoutes(app, auth)
  registerAdminSubmissionRoutes(app, pool, {
    requireSession: auth.requireSession,
    requireCsrf: auth.requireCsrf,
    getActor: (request) => auth.getSession(request).user,
  })
}
