const taskSources = ['dobro', 'department-partner', 'department'] as const
type TaskSource = (typeof taskSources)[number]

interface ContactPayload {
  organization: string
  name: string
  phone: string
  email: string
  consent: true
}

export interface FeedbackPayload extends ContactPayload {
  message: string
}

export interface TaskApplicationPayload extends ContactPayload {
  source: TaskSource
  department: string
  projectName: string
  projectDescription: string
  projectUrl: string
  audience: string
  beneficiaryCount: number
  mechanism: string
  deliverable: string
  skills: string
  disciplines: string
  startDate: string
  endDate: string
  surname: string
  patronymic: string | null
  noPatronymic: boolean
  extraInfo: string
}

type FieldErrors = Record<string, string>
type PayloadObject = Record<string, unknown>
type ValidationResult<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors }

const requiredTextError = 'Заполните это поле.'
const invalidTextError = 'Введите текстовое значение.'
const invalidPayloadError = 'Передайте данные формы в виде объекта JSON.'
const invalidCountError = 'Введите целое неотрицательное число.'
const invalidStartDateError = 'Выберите дату в пределах весеннего или осеннего семестра.'
const invalidEndDateError =
  'Дата окончания должна приходиться на тот же семестр, что и дата начала.'
const semesters = [
  { firstDay: '02-09', lastDay: '05-25' },
  { firstDay: '09-25', lastDay: '12-05' },
] as const
const maxPostgresDateYear = 5_874_897

// Matches the syntax of the browser's single-value email input.
const emailAddress =
  /^[a-z0-9.!#$%&'*+/=?^_\u0060{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i

function isPayloadObject(value: unknown): value is PayloadObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readText(payload: PayloadObject, errors: FieldErrors, field: string, required = true) {
  const value = payload[field]
  if (value === undefined) {
    if (required) errors[field] = requiredTextError
    return ''
  }
  if (typeof value !== 'string' || value.includes('\0')) {
    errors[field] = invalidTextError
    return ''
  }
  const normalized = value.trim()
  if (required && !normalized) errors[field] = requiredTextError
  return normalized
}

function readContactFields(payload: PayloadObject, errors: FieldErrors): ContactPayload {
  const organization = readText(payload, errors, 'organization')
  const name = readText(payload, errors, 'name')
  const phone = readText(payload, errors, 'phone')
  const email = readText(payload, errors, 'email')
  const phoneDigits = phone.replace(/\D/g, '')
  if (
    phone &&
    (!/^\+?[\d\s().-]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15)
  ) {
    errors.phone = 'Введите корректный номер телефона.'
  }
  if (email && !emailAddress.test(email))
    errors.email = 'Введите корректный адрес электронной почты.'
  if (payload.consent !== true)
    errors.consent = 'Подтвердите согласие на обработку персональных данных.'
  return { organization, name, phone, email, consent: true }
}

function readCalendarDate(value: string) {
  const match = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined

  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  if (!Number.isInteger(year) || year < 1 || year > maxPostgresDateYear) return undefined

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysPerMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (day < 1 || day > (daysPerMonth[month - 1] ?? 0)) return undefined

  const monthDay = monthText + '-' + dayText
  const semester = semesters.find(
    ({ firstDay, lastDay }) => monthDay >= firstDay && monthDay <= lastDay,
  )
  return { year, monthDay, semester, value: String(year).padStart(4, '0') + '-' + monthDay }
}

function readProjectPeriod(payload: PayloadObject, errors: FieldErrors) {
  const startText = readText(payload, errors, 'startDate')
  const endText = readText(payload, errors, 'endDate')
  const start = readCalendarDate(startText)
  const end = readCalendarDate(endText)

  if (startText && !start?.semester) errors.startDate = invalidStartDateError
  if (endText) {
    if (
      start &&
      end &&
      (end.year < start.year || (end.year === start.year && end.monthDay < start.monthDay))
    ) {
      errors.endDate = 'Дата окончания должна быть не раньше даты начала.'
    } else if (
      !end?.semester ||
      (start?.semester && (end.semester !== start.semester || end.year !== start.year))
    ) {
      errors.endDate = invalidEndDateError
    }
  }

  return { startDate: start?.value ?? '', endDate: end?.value ?? '' }
}

export function validateFeedback(value: unknown): ValidationResult<FeedbackPayload> {
  if (!isPayloadObject(value)) return { ok: false, fieldErrors: { data: invalidPayloadError } }
  const errors: FieldErrors = {}
  const data = { ...readContactFields(value, errors), message: readText(value, errors, 'message') }
  return Object.keys(errors).length ? { ok: false, fieldErrors: errors } : { ok: true, data }
}

export function validateTaskApplication(value: unknown): ValidationResult<TaskApplicationPayload> {
  if (!isPayloadObject(value)) return { ok: false, fieldErrors: { data: invalidPayloadError } }
  const errors: FieldErrors = {}

  const source = taskSources.find((option) => option === value.source)
  if (!source) errors.source = 'Выберите один из вариантов.'

  const url = readText(value, errors, 'projectUrl', false)
  if (!errors.projectUrl) {
    if (!url && source === 'dobro') errors.projectUrl = 'Укажите ссылку на проект.'
    if (url && (!/^https?:\/\//i.test(url) || !URL.canParse(url))) {
      errors.projectUrl = 'Введите полный адрес ссылки, начинающийся с https:// или http://.'
    }
  }

  const beneficiaryCount = value.beneficiaryCount
  if (
    typeof beneficiaryCount !== 'number' ||
    !Number.isSafeInteger(beneficiaryCount) ||
    beneficiaryCount < 0
  ) {
    errors.beneficiaryCount = invalidCountError
  }

  const noPatronymic = value.noPatronymic
  if (typeof noPatronymic !== 'boolean') errors.noPatronymic = 'Укажите, отсутствует ли отчество.'
  if (noPatronymic === true && value.patronymic !== undefined && value.patronymic !== null) {
    errors.patronymic = 'При отметке «Нет отчества» оставьте это поле пустым.'
  }

  const fields = {
    ...readContactFields(value, errors),
    department: readText(value, errors, 'department'),
    projectName: readText(value, errors, 'projectName'),
    projectDescription: readText(value, errors, 'projectDescription'),
    projectUrl: url,
    audience: readText(value, errors, 'audience'),
    mechanism: readText(value, errors, 'mechanism'),
    deliverable: readText(value, errors, 'deliverable'),
    skills: readText(value, errors, 'skills'),
    disciplines: readText(value, errors, 'disciplines'),
    ...readProjectPeriod(value, errors),
    surname: readText(value, errors, 'surname'),
    patronymic: noPatronymic === true ? null : readText(value, errors, 'patronymic'),
    extraInfo: readText(value, errors, 'extraInfo'),
  }

  if (
    !source ||
    typeof beneficiaryCount !== 'number' ||
    typeof noPatronymic !== 'boolean' ||
    Object.keys(errors).length
  ) {
    return { ok: false, fieldErrors: errors }
  }
  return { ok: true, data: { ...fields, source, beneficiaryCount, noPatronymic } }
}
