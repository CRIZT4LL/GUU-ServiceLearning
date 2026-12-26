import type { FastifyReply, FastifyRequest } from 'fastify'
import type { AdminSubmissionService } from './service.js'

export type SubmissionParams = { id: string }
export type AttachmentParams = SubmissionParams & { attachmentId: string }
type SubmissionRequest = FastifyRequest<{ Params: SubmissionParams }>
type AttachmentRequest = FastifyRequest<{ Params: AttachmentParams }>

const extensions = new Map([
  ['application/pdf', 'pdf'],
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
])

function attachmentHeaders(originalName: string, mediaType: string) {
  const extension = extensions.get(mediaType)
  const fallback = extension ? `attachment.${extension}` : 'attachment'
  const encoded = encodeURIComponent(originalName).replace(
    /['()*]/g,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
  )
  return {
    'Content-Type': extension ? mediaType : 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  }
}

export function createAdminSubmissionController(
  service: AdminSubmissionService,
  getActor: (request: FastifyRequest) => { id: string; username: string },
) {
  return {
    stats: () => service.stats(),
    list: (request: FastifyRequest) => service.list(request.query),
    detail: (request: SubmissionRequest) => service.detail(request.params.id),
    history: (request: SubmissionRequest) => service.history(request.params.id),
    changeStatus: (request: SubmissionRequest) =>
      service.changeStatus(request.params.id, request.body, getActor(request).id),

    async download(request: AttachmentRequest, reply: FastifyReply) {
      const attachment = await service.attachment(request.params.id, request.params.attachmentId)
      return reply
        .headers(attachmentHeaders(attachment.originalName, attachment.mediaType))
        .send(attachment.content)
    },
  }
}
