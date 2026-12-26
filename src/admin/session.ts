import { createContext, useContext } from 'react'
import type { Session } from './model'

export type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'unavailable'; message: string }
  | { status: 'authenticated'; session: Session }

export interface SessionContext {
  state: SessionState
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refresh: () => void
  request: (path: string, init?: RequestInit) => Promise<Response>
}

export const AdminSession = createContext<SessionContext | null>(null)

export function useAdminSession() {
  const value = useContext(AdminSession)
  if (!value) throw new Error('Административная сессия недоступна.')
  return value
}
