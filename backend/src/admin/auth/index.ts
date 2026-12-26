import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { ApiError } from '../../errors.js'
import { isLoginPassword, normalizeUsername, verifyPassword } from './password.js'
import { createAdminAuthRepository } from './repository.js'
import type { AdminIdentity } from './repository.js'

const routePrefix = '/api/v1/admin'
const cookieName = 'guu_admin_session'
const tokenFormat = /^[A-Za-z0-9_-]{43}$/u
const ipAttemptsPerMinute = 5
const accountAttempts = 10
const attemptWindow = 15 * 60_000
const maxTrackedAccounts = 4096

export interface AdminAuthOptions {
  allowedOrigins: readonly string[]
  cookieSecure: boolean
  sessionTtlSeconds?: number
}

export interface AdminSession {
  user: AdminIdentity
  csrfToken: string
  expiresAt: string
}

function deniedLogin() {
  return new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный логин или пароль.')
}

function sessionRequired() {
  return new ApiError(401, 'UNAUTHENTICATED', 'Войдите в административную панель.')
}

function csrfRejected() {
  return new ApiError(403, 'CSRF_REJECTED', 'Не удалось подтвердить источник запроса.')
}

function hashToken(token: string) {
  return createHash('sha256').update(token, 'ascii').digest()
}

function createCsrfToken(token: string) {
  return createHmac('sha256', token).update('guu-admin-csrf-v1').digest('base64url')
}

function createSessionPayload(user: AdminIdentity, token: string, expiresAt: Date): AdminSession {
  return { user, csrfToken: createCsrfToken(token), expiresAt: expiresAt.toISOString() }
}

function requestToken(request: FastifyRequest) {
  const token = request.cookies[cookieName]
  if (token && tokenFormat.test(token)) return token
}

async function database<Result>(operation: () => Promise<Result>) {
  try {
    return await operation()
  } catch {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Хранилище временно недоступно.')
  }
}

function createAccountThrottle() {
  const attempts = new Map<string, { count: number; until: number }>()

  return {
    consume(username: string, reply: FastifyReply) {
      const now = Date.now()
      const active = attempts.get(username)

      if (active && active.until > now) {
        if (active.count >= accountAttempts) {
          reply.header('Retry-After', Math.ceil((active.until - now) / 1000))
          throw new ApiError(429, 'RATE_LIMITED', 'Слишком много попыток. Повторите позже.')
        }

        active.count += 1
        return
      }

      if (attempts.size >= maxTrackedAccounts) {
        for (const [name, attempt] of attempts) {
          if (attempt.until <= now) attempts.delete(name)
        }
      }
      if (attempts.size >= maxTrackedAccounts) {
        reply.header('Retry-After', 60)
        throw new ApiError(429, 'RATE_LIMITED', 'Слишком много попыток. Повторите позже.')
      }

      attempts.set(username, { count: 1, until: now + attemptWindow })
    },

    reset(username: string) {
      attempts.delete(username)
    },
  }
}

function credentials(body: unknown) {
  if (!body || typeof body !== 'object' || !('username' in body) || !('password' in body)) {
    throw deniedLogin()
  }

  const username = normalizeUsername(body.username)
  if (!username || !isLoginPassword(body.password)) throw deniedLogin()
  return { username, password: body.password }
}

export function createAdminAuth(pool: Pool, options: AdminAuthOptions) {
  const repository = createAdminAuthRepository(pool)
  const throttle = createAccountThrottle()
  const sessions = new WeakMap<FastifyRequest, { payload: AdminSession; tokenHash: Buffer }>()
  const ttlSeconds = options.sessionTtlSeconds ?? 28_800
  const cookie = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: options.cookieSecure,
    path: routePrefix,
  }

  function requireOrigin(request: FastifyRequest) {
    const origin = request.headers.origin
    if (!origin || !options.allowedOrigins.includes(origin)) throw csrfRejected()
  }

  function sessionFor(request: FastifyRequest) {
    const session = sessions.get(request)
    if (!session) throw sessionRequired()
    return session
  }

  function getSession(request: FastifyRequest) {
    return sessionFor(request).payload
  }

  async function requireSession(request: FastifyRequest) {
    const token = requestToken(request)
    if (!token) throw sessionRequired()

    const tokenHash = hashToken(token)
    const active = await database(() => repository.findSession(tokenHash))
    if (!active) throw sessionRequired()

    const user = { id: active.id, username: active.username }
    sessions.set(request, {
      tokenHash,
      payload: createSessionPayload(user, token, active.expires_at),
    })
  }

  async function requireCsrf(request: FastifyRequest) {
    requireOrigin(request)
    const presented = request.headers['x-csrf-token']
    if (typeof presented !== 'string' || !tokenFormat.test(presented)) throw csrfRejected()

    const expected = getSession(request).csrfToken
    if (!timingSafeEqual(Buffer.from(presented, 'ascii'), Buffer.from(expected, 'ascii'))) {
      throw csrfRejected()
    }
  }

  async function requireLoginOrigin(request: FastifyRequest) {
    requireOrigin(request)
    if (request.headers['x-admin-request'] !== '1') throw csrfRejected()

    const mediaType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase()
    if (mediaType !== 'application/json') {
      throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Передайте данные как application/json.')
    }
  }

  async function login(request: FastifyRequest, reply: FastifyReply) {
    const { username, password } = credentials(request.body)
    throttle.consume(username, reply)

    const account = await database(() => repository.findAccount(username))
    const matches = await verifyPassword(password, account?.password_hash)
    if (!account || !matches) throw deniedLogin()

    const token = randomBytes(32).toString('base64url')
    const previous = requestToken(request)
    const user = { id: account.id, username: account.username }
    const expiresAt = await database(() =>
      repository.startSession(
        user.id,
        hashToken(token),
        ttlSeconds,
        previous ? hashToken(previous) : undefined,
      ),
    )

    throttle.reset(username)
    reply.setCookie(cookieName, token, { ...cookie, maxAge: ttlSeconds })
    return createSessionPayload(user, token, expiresAt)
  }

  async function logout(request: FastifyRequest, reply: FastifyReply) {
    const { tokenHash } = sessionFor(request)
    await database(() => repository.revokeSession(tokenHash))
    return reply.clearCookie(cookieName, cookie).status(204).send()
  }

  return { getSession, requireSession, requireCsrf, requireLoginOrigin, login, logout }
}

export type AdminAuth = ReturnType<typeof createAdminAuth>

export function registerAdminAuthRoutes(app: FastifyInstance, auth: AdminAuth) {
  app.post(
    `${routePrefix}/login`,
    {
      bodyLimit: 4096,
      config: { rateLimit: { max: ipAttemptsPerMinute, timeWindow: '1 minute' } },
      onRequest: auth.requireLoginOrigin,
    },
    auth.login,
  )

  app.get(`${routePrefix}/session`, { onRequest: auth.requireSession }, async (request) =>
    auth.getSession(request),
  )

  app.post(
    `${routePrefix}/logout`,
    { onRequest: [auth.requireSession, auth.requireCsrf] },
    auth.logout,
  )
}
