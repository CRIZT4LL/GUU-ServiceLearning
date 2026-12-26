import { ApiError } from '../../errors.js'

export const statusValues = ['new', 'in_progress', 'processed', 'archived'] as const
const kindValues = ['task_application', 'feedback'] as const
const sortValues = ['newest', 'oldest'] as const
const maxPageSize = 100
const listKeys = new Set(['kind', 'status', 'q', 'page', 'pageSize', 'sort'])

export type SubmissionStatus = (typeof statusValues)[number]
export type SubmissionKind = (typeof kindValues)[number]

export interface ListQuery {
  kind: SubmissionKind | null
  status: SubmissionStatus | null
  q: string
  page: number
  pageSize: number
  sort: (typeof sortValues)[number]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function option<T extends string>(
  value: unknown,
  allowed: readonly T[],
  callback: () => never,
): T | null {
  if (value === undefined) return null
  return allowed.find((item) => item === value) ?? callback()
}

function invalidQuery(): never {
  throw new ApiError(400, 'INVALID_QUERY', 'Проверьте параметры списка записей.')
}

function positiveInt(value: unknown, fallback: number, max: number) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || value.length > 16 || !/^[1-9]\d*$/.test(value)) invalidQuery()
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed > max) invalidQuery()
  return parsed
}

export function readListQuery(query: unknown): ListQuery {
  if (!isRecord(query) || Object.keys(query).some((key) => !listKeys.has(key))) invalidQuery()
  const q = query.q ?? ''
  if (typeof q !== 'string' || q.length > 200 || q.includes('\0')) invalidQuery()
  const pageSize = positiveInt(query.pageSize, 20, maxPageSize)

  return {
    kind: option(query.kind, kindValues, invalidQuery),
    status: option(query.status, statusValues, invalidQuery),
    q: q.trim(),
    page: positiveInt(query.page, 1, Math.floor(Number.MAX_SAFE_INTEGER / pageSize)),
    pageSize,
    sort: option(query.sort, sortValues, invalidQuery) ?? 'newest',
  }
}

export function readUuid(value: unknown): string {
  const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
  if (typeof value !== 'string' || !uuid.test(value)) {
    throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор.')
  }
  return value
}

function invalidStatus(): never {
  throw new ApiError(422, 'INVALID_STATUS', 'Выберите допустимый статус.', {
    status: 'Выберите допустимый статус.',
  })
}

export function readStatus(body: unknown): SubmissionStatus {
  if (!isRecord(body) || Object.keys(body).length !== 1) return invalidStatus()
  return option(body.status, statusValues, invalidStatus) ?? invalidStatus()
}
