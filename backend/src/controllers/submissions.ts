import type { FastifyReply, FastifyRequest } from 'fastify'
import type { SubmissionService } from '../services/submissions.js'

export function createSubmissionHandlers(service: SubmissionService) {
  return {
    async health(_request: FastifyRequest, reply: FastifyReply) {
      await service.checkHealth()
      return reply.send({ status: 'ok' })
    },

    async feedback(request: FastifyRequest, reply: FastifyReply) {
      const id = await service.submitFeedback(request.body, request.headers['content-type'] ?? '')
      return reply.code(201).send({ id })
    },

    async taskApplication(request: FastifyRequest, reply: FastifyReply) {
      const id = await service.submitTaskApplication(
        request.body,
        request.headers['content-type'] ?? '',
      )
      return reply.code(201).send({ id })
    },
  }
}
