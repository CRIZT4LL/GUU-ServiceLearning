import type { FormAttachment, FormErrors } from './formModel'

export type FormEndpoint = '/api/v1/feedback' | '/api/v1/task-applications'

type SubmissionResult = { saved: true } | { saved: false; notice: string; errors: FormErrors }
const submissionTimeout = 35_000
export const connectionNotice =
  'Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function submitForm<Draft extends { attachments: readonly FormAttachment[] }>(
  endpoint: FormEndpoint,
  draft: Draft,
  signal: AbortSignal,
): Promise<SubmissionResult> {
  const { attachments, ...data } = draft
  const body = new FormData()
  body.append('data', JSON.stringify(data))
  for (const file of attachments) body.append('attachments', file)

  const response = await fetch(endpoint, {
    method: 'POST',
    body,
    signal: AbortSignal.any([signal, AbortSignal.timeout(submissionTimeout)]),
  })
  const result: unknown = await response.json().catch(() => null)

  if (response.status === 201 && isRecord(result) && typeof result.id === 'string' && result.id) {
    return { saved: true }
  }

  const fieldErrors =
    (response.status === 422 || response.status === 413) &&
    isRecord(result) &&
    isRecord(result.fieldErrors)
      ? Object.entries(result.fieldErrors).filter((entry): entry is [string, string] => {
          return typeof entry[1] === 'string' && entry[1].length > 0
        })
      : []

  return {
    saved: false,
    notice: failureNotice(response.status, result),
    errors: Object.fromEntries(fieldErrors),
  }
}

function failureNotice(status: number, result: unknown) {
  if (status === 502 || status === 504) return connectionNotice
  if (isRecord(result) && typeof result.message === 'string' && result.message) {
    return result.message
  }
  return 'Не удалось сохранить данные. Попробуйте ещё раз.'
}
