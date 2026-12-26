import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { LogController } from 'fastify'
import type { Pool } from 'pg'
import { registerAdminRoutes } from './admin/index.js'
import type { AppConfig } from './config.js'
import { ApiError, registerErrors } from './errors.js'
import type { SubmissionRepository } from './repositories/submissions.js'
import { registerRoutes } from './routes/index.js'
import { createSubmissionService } from './services/submissions.js'

export async function createApp(
  config: AppConfig,
  repository: SubmissionRepository,
  logger = false,
  adminPool?: Pool,
) {
  const app = Fastify({
    bodyLimit: config.upload.maxBodyBytes,
    requestTimeout: 25_000,
    connectionTimeout: 30_000,
    trustProxy: false,
    logController: new LogController({ disableRequestLogging: true }),
    logger,
  })
  registerErrors(app)
  if (adminPool) await app.register(cookie)
  app.addContentTypeParser('multipart/form-data', { parseAs: 'buffer' }, (_request, body, done) => {
    done(null, body)
  })
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    const origin = request.headers.origin
    if (origin && !config.allowedOrigins.includes(origin)) {
      throw new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'Источник запроса не разрешён.')
    }
  })
  await app.register(cors, {
    origin: [...config.allowedOrigins],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    credentials: false,
  })
  await app.register(rateLimit, {
    max: 60,
    timeWindow: 60_000,
    errorResponseBuilder: () =>
      new ApiError(429, 'RATE_LIMITED', 'Слишком много попыток. Повторите позже.'),
  })
  registerRoutes(app, createSubmissionService(repository, config.upload), config)
  if (adminPool) registerAdminRoutes(app, adminPool, config)
  return app
}
