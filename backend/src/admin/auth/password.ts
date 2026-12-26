import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const saltLength = 16
const keyLength = 32
const cost = { N: 32_768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const prefix = `scrypt$${cost.N}$${cost.r}$${cost.p}$`
const dummySalt = randomBytes(saltLength)
const dummyKey = randomBytes(keyLength)

export function normalizeUsername(value: unknown): string | undefined {
  if (typeof value !== 'string') return

  const username = value.trim()
  if (/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,63}$/u.test(username)) return username.toLowerCase()
}

export function isLoginPassword(value: unknown): value is string {
  if (typeof value !== 'string' || Buffer.byteLength(value) > 512 || /[\0\r\n]/u.test(value)) {
    return false
  }

  const length = Array.from(value).length
  return length > 0 && length <= 128
}

export function isNewPassword(value: string) {
  return isLoginPassword(value) && Array.from(value).length >= 15
}

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, cost, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}

export async function hashPassword(password: string) {
  if (!isNewPassword(password)) throw new Error('Пароль должен содержать от 15 до 128 символов.')

  const salt = randomBytes(saltLength)
  const key = await deriveKey(password, salt)
  return `${prefix}${salt.toString('base64url')}$${key.toString('base64url')}`
}

function decodeHash(hash: string | undefined) {
  if (!hash?.startsWith(prefix)) return

  const [saltPart, keyPart, extra] = hash.slice(prefix.length).split('$')
  if (!saltPart || !keyPart || extra !== undefined) return

  const salt = Buffer.from(saltPart, 'base64url')
  const key = Buffer.from(keyPart, 'base64url')
  if (salt.length === saltLength && key.length === keyLength) return { salt, key }
}

export async function verifyPassword(password: string, hash: string | undefined) {
  const stored = decodeHash(hash)
  const key = await deriveKey(password, stored?.salt ?? dummySalt)
  const matches = timingSafeEqual(key, stored?.key ?? dummyKey)
  return stored !== undefined && matches
}
