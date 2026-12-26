import { useEffect, useState } from 'react'
import { readAdminJson } from './api'
import { useAdminSession } from './session'

type Resource<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string }

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось выполнить операцию.'
}

export function useAdminResource<T>(path: string) {
  const { request } = useAdminSession()
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ key: string; resource: Resource<T> }>()
  const key = path + ':' + revision

  useEffect(() => {
    const controller = new AbortController()
    request(path, { signal: controller.signal })
      .then(readAdminJson<T>)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, resource: { status: 'ready', data } })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key, resource: { status: 'error', message: errorMessage(error) } })
        }
      })
    return () => controller.abort()
  }, [key, path, request])

  return {
    resource: result?.key === key ? result.resource : ({ status: 'loading' } as const),
    reload: () => setRevision((value) => value + 1),
  }
}
