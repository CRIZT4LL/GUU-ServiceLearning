import { allowedAttachmentMediaTypes } from './validation/attachments.js'

const mib = 1024 * 1024
const multipartOverheadBytes = 64 * 1024

export interface UploadLimits {
  maxFiles: number
  maxFileBytes: number
  maxDataBytes: number
  maxBodyBytes: number
  allowedMediaTypes: readonly string[]
}

export interface AppConfig {
  port: number
  allowedOrigins: readonly string[]
  upload: UploadLimits
  submissionRateLimit: number
  admin: {
    cookieSecure: boolean
    sessionTtlSeconds: number
  }
}

function configuredInt(
  env: NodeJS.ProcessEnv,
  key: string,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = env[key]
  if (raw === undefined) return fallback
  const value = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${key}: ожидается целое число от ${min} до ${max}.`)
  }
  return value
}

function originList(input: string) {
  const values = input
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return Array.from(
    new Set(
      values.map((value) => {
        const url = URL.canParse(value) ? new URL(value) : null
        if (!url || !['http:', 'https:'].includes(url.protocol) || value !== url.origin) {
          throw new Error('API_ALLOWED_ORIGINS: укажите HTTP(S)-источники без путей и подстановок.')
        }
        return url.origin
      }),
    ),
  )
}

function secureAdminCookie(value: string | undefined) {
  if (value === undefined || value === 'true') return true
  if (value === 'false') return false
  throw new Error('ADMIN_COOKIE_SECURE: укажите true или false.')
}

export function readAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const maxFiles = configuredInt(env, 'UPLOAD_MAX_FILES', 3, 0, 10)
  const maxFileBytes = configuredInt(env, 'UPLOAD_MAX_FILE_BYTES', 5 * mib, 1, 10 * mib)
  const maxDataBytes = configuredInt(env, 'UPLOAD_MAX_DATA_BYTES', 64 * 1024, 1024, 256 * 1024)
  const allowedMediaTypes = Array.from(
    new Set(
      (env.UPLOAD_ALLOWED_MEDIA_TYPES ?? allowedAttachmentMediaTypes.join(','))
        .split(',')
        .map((type) => type.trim())
        .filter(Boolean),
    ),
  )
  if (maxFiles && !allowedMediaTypes.length) {
    throw new Error('Укажите UPLOAD_ALLOWED_MEDIA_TYPES или отключите вложения.')
  }
  if (
    allowedMediaTypes.some(
      (type) => !(allowedAttachmentMediaTypes as readonly string[]).includes(type),
    )
  ) {
    throw new Error('UPLOAD_ALLOWED_MEDIA_TYPES: поддерживаются PDF, PNG и JPEG.')
  }

  return {
    port: configuredInt(env, 'API_PORT', 3001, 1, 65535),
    allowedOrigins: originList(
      env.API_ALLOWED_ORIGINS ??
        'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173',
    ),
    submissionRateLimit: configuredInt(env, 'API_RATE_LIMIT_PER_MINUTE', 12, 1, 120),
    admin: {
      cookieSecure: secureAdminCookie(env.ADMIN_COOKIE_SECURE),
      sessionTtlSeconds: configuredInt(env, 'ADMIN_SESSION_TTL_SECONDS', 28_800, 60, 86_400),
    },
    upload: {
      maxFiles,
      maxFileBytes,
      maxDataBytes,
      maxBodyBytes: Math.min(
        32 * mib,
        maxFiles * maxFileBytes + maxDataBytes + multipartOverheadBytes,
      ),
      allowedMediaTypes,
    },
  }
}

export function readDatabaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const value = env.DATABASE_URL
  if (
    !value ||
    !URL.canParse(value) ||
    !['postgresql:', 'postgres:'].includes(new URL(value).protocol)
  ) {
    throw new Error('DATABASE_URL: требуется адрес PostgreSQL.')
  }
  return value
}
