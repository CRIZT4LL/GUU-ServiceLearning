export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function fetchAdmin(path: string, init?: RequestInit) {
  let response: Response
  try {
    response = await fetch('/api/v1/admin' + path, {
      ...init,
      cache: 'no-store',
      credentials: 'same-origin',
    })
  } catch (error) {
    if (init?.signal?.aborted) throw error
    throw new Error('Не удалось связаться с сервером. Повторите попытку.', { cause: error })
  }
  if (response.ok) return response

  const body: unknown = await response.json().catch(() => undefined)
  const message =
    body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
      ? body.message
      : 'Не удалось выполнить запрос. Повторите попытку.'
  throw new AdminApiError(response.status, message)
}

export function readAdminJson<T>(response: Response): Promise<T> {
  return response.json()
}

export function jsonBody(value: object, init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers)
  headers.set('Content-Type', 'application/json')
  return { ...init, headers, body: JSON.stringify(value) }
}
