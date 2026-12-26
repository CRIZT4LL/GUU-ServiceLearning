import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AdminApiError, fetchAdmin, jsonBody, readAdminJson } from './api'
import type { Session } from './model'
import { errorMessage } from './resource'
import { AdminSession } from './session'
import type { SessionState } from './session'

function isUnauthorized(error: unknown) {
  return error instanceof AdminApiError && error.status === 401
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [refreshKey, setRefreshKey] = useState(0)
  const session = state.status === 'authenticated' ? state.session : null
  const refresh = useCallback(() => {
    setState({ status: 'loading' })
    setRefreshKey((key) => key + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchAdmin('/session', { signal: controller.signal })
      .then(readAdminJson<Session>)
      .then((session) => {
        if (!controller.signal.aborted) setState({ status: 'authenticated', session })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState(
          isUnauthorized(error)
            ? { status: 'anonymous' }
            : { status: 'unavailable', message: errorMessage(error) },
        )
      })
    return () => controller.abort()
  }, [refreshKey])

  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) refresh()
    }

    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [refresh])

  useEffect(() => {
    if (!session) return
    const remaining = Date.parse(session.expiresAt) - Date.now()
    if (!Number.isFinite(remaining)) return
    const timer = window.setTimeout(
      () =>
        setState((current) =>
          current.status === 'authenticated' && current.session === session
            ? { status: 'anonymous' }
            : current,
        ),
      Math.max(0, remaining),
    )
    return () => window.clearTimeout(timer)
  }, [session])

  const request = useCallback(
    async (path: string, init?: RequestInit) => {
      if (!session) throw new AdminApiError(401, 'Войдите в систему.')
      const method = (init?.method ?? 'GET').toUpperCase()
      const headers = new Headers(init?.headers)
      if (method !== 'GET' && method !== 'HEAD') headers.set('X-CSRF-Token', session.csrfToken)
      try {
        return await fetchAdmin(path, { ...init, headers })
      } catch (error) {
        if (isUnauthorized(error)) {
          setState((current) =>
            current.status === 'authenticated' && current.session === session
              ? { status: 'anonymous' }
              : current,
          )
        }
        throw error
      }
    },
    [session],
  )

  async function signIn(username: string, password: string) {
    const response = await fetchAdmin(
      '/login',
      jsonBody({ username, password }, { method: 'POST', headers: { 'X-Admin-Request': '1' } }),
    )
    const result = await readAdminJson<Session>(response)
    setState({ status: 'authenticated', session: result })
  }

  async function signOut() {
    await request('/logout', { method: 'POST' })
    setState({ status: 'anonymous' })
  }

  return (
    <AdminSession.Provider value={{ state, signIn, signOut, refresh, request }}>
      {children}
    </AdminSession.Provider>
  )
}
