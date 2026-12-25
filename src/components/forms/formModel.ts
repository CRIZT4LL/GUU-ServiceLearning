export const taskSourceOptions = [
  { value: 'dobro', label: 'Задача от партнера с платформы добро.рф' },
  { value: 'department-partner', label: 'Задача от партнера кафедры' },
  { value: 'department', label: 'Задача кафедры' },
] as const

export type TaskSource = (typeof taskSourceOptions)[number]['value']
export type FormAttachment = File
export type FormErrors = Partial<Record<string, string>>

interface ContactFields {
  organization: string
  name: string
  phone: string
  email: string
  consent: boolean
  attachments: readonly FormAttachment[]
}

export interface FeedbackDraft extends ContactFields {
  message: string
}

export interface TaskApplicationDraft extends ContactFields {
  source: TaskSource | null
  department: string
  projectName: string
  projectDescription: string
  projectUrl: string
  audience: string
  beneficiaryCount: number | null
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

function readText(data: FormData, name: string) {
  const entry = data.get(name)
  return typeof entry === 'string' ? entry.trim() : ''
}

function readContactFields(data: FormData): ContactFields {
  return {
    organization: readText(data, 'organization'),
    name: readText(data, 'name'),
    phone: readText(data, 'phone'),
    email: readText(data, 'email'),
    consent: data.has('consent'),
    attachments: data
      .getAll('attachments')
      .filter((entry): entry is FormAttachment => typeof entry !== 'string' && entry.name !== ''),
  }
}

export function readFeedbackDraft(data: FormData): FeedbackDraft {
  return { ...readContactFields(data), message: readText(data, 'message') }
}

export function readTaskApplicationDraft(data: FormData): TaskApplicationDraft {
  const source = readText(data, 'source')
  const count = readText(data, 'beneficiaryCount')
  const noPatronymic = data.has('noPatronymic')

  return {
    ...readContactFields(data),
    source: taskSourceOptions.find((option) => option.value === source)?.value ?? null,
    department: readText(data, 'department'),
    projectName: readText(data, 'projectName'),
    projectDescription: readText(data, 'projectDescription'),
    projectUrl: readText(data, 'projectUrl'),
    audience: readText(data, 'audience'),
    beneficiaryCount: count === '' ? null : Number(count),
    mechanism: readText(data, 'mechanism'),
    deliverable: readText(data, 'deliverable'),
    skills: readText(data, 'skills'),
    disciplines: readText(data, 'disciplines'),
    startDate: readText(data, 'startDate'),
    endDate: readText(data, 'endDate'),
    surname: readText(data, 'surname'),
    patronymic: noPatronymic ? null : readText(data, 'patronymic'),
    noPatronymic,
    extraInfo: readText(data, 'extraInfo'),
  }
}

const semesters = [
  { firstDay: '02-09', lastDay: '05-25' },
  { firstDay: '09-25', lastDay: '12-05' },
] as const

function readCalendarDate(value: string) {
  const match = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const monthLengths = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (!Number.isSafeInteger(year) || year < 1 || day < 1 || day > (monthLengths[month - 1] ?? 0)) {
    return null
  }

  const monthDay = value.slice(-5)
  const semester = semesters.find(
    ({ firstDay, lastDay }) => monthDay >= firstDay && monthDay <= lastDay,
  )
  return { year, yearText: match[1], monthDay, semester }
}

export function getEndDateBounds(startDate: string): { min?: string; max?: string } {
  const start = readCalendarDate(startDate)
  if (!start) return {}

  return {
    min: startDate,
    max: start.semester ? `${start.yearText}-${start.semester.lastDay}` : undefined,
  }
}

export function requiresProjectUrl(source: TaskSource | null) {
  return source === 'dobro'
}

function validatePhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15)) {
    return 'Введите корректный номер телефона.'
  }
}

export function validateFeedbackDraft(data: FeedbackDraft): FormErrors {
  return { phone: validatePhone(data.phone) }
}

function validateProjectUrl(projectUrl: string, source: TaskSource | null) {
  if (!projectUrl) return requiresProjectUrl(source) ? 'Укажите ссылку на проект.' : undefined

  if (!/^https?:\/\//i.test(projectUrl) || !URL.canParse(projectUrl)) {
    return 'Введите полный адрес ссылки, начинающийся с https:// или http://.'
  }
}

export function validateTaskApplicationDraft(data: TaskApplicationDraft): FormErrors {
  const errors: FormErrors = {
    phone: validatePhone(data.phone),
    projectUrl: validateProjectUrl(data.projectUrl, data.source),
  }

  if (!data.source) errors.source = 'Выберите один из вариантов.'
  if (
    data.beneficiaryCount !== null &&
    (!Number.isSafeInteger(data.beneficiaryCount) || data.beneficiaryCount < 0)
  ) {
    errors.beneficiaryCount = 'Введите целое неотрицательное число.'
  }

  const start = readCalendarDate(data.startDate)
  const end = readCalendarDate(data.endDate)

  if (data.startDate && !start?.semester) {
    errors.startDate = 'Выберите дату в пределах весеннего или осеннего семестра.'
  }

  if (data.endDate) {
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
      errors.endDate = 'Дата окончания должна приходиться на тот же семестр, что и дата начала.'
    }
  }

  return errors
}
