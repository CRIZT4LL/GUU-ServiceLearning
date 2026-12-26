import type { FastifyInstance } from 'fastify'
import type { AppConfig } from '../config.js'
import { createSubmissionHandlers } from '../controllers/submissions.js'
import type { SubmissionService } from '../services/submissions.js'

export function registerRoutes(
  app: FastifyInstance,
  service: SubmissionService,
  config: AppConfig,
) {
  const handlers = createSubmissionHandlers(service)
  const options = { config: { rateLimit: { max: config.submissionRateLimit, timeWindow: 60_000 } } }
  app.get('/api/v1/health', handlers.health)
  app.post('/api/v1/feedback', options, handlers.feedback)
  app.post('/api/v1/task-applications', options, handlers.taskApplication)
}
