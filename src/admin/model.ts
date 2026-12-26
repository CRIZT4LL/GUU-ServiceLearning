import { taskSourceOptions } from '../components/forms/formModel'
import type { FeedbackDraft, TaskApplicationDraft } from '../components/forms/formModel'

export const statusLabels = {
  new: 'Новая',
  in_progress: 'В работе',
  processed: 'Обработана',
  archived: 'Архивная',
}

export type Status = keyof typeof statusLabels
export type Kind = 'feedback' | 'task_application'

export const sections = {
  task_application: { path: '/admin/task-applications', title: 'Заявки на социальные задачи' },
  feedback: { path: '/admin/feedback', title: 'Обращения' },
} satisfies Record<Kind, { path: string; title: string }>

export interface AdminUser {
  id: string
  username: string
}

export interface Session {
  user: AdminUser
  csrfToken: string
  expiresAt: string
}

export interface Statistics {
  taskApplications: number
  feedback: number
  new: number
  inProgress: number
  processed: number
}

export interface SubmissionSummary {
  id: string
  kind: Kind
  status: Status
  organization: string
  name: string
  email: string
  createdAt: string
}

export interface SubmissionPage {
  items: SubmissionSummary[]
  total: number
  page: number
  pageSize: number
}

export interface Attachment {
  id: string
  originalName: string
  mediaType: string
  sizeBytes: number
}

interface SubmissionDetails {
  id: string
  status: Status
  createdAt: string
  attachments: Attachment[]
  consent: {
    accepted: boolean
    acceptedAt: string
    noticeVersion: string
  } | null
}

type FeedbackFields = Omit<FeedbackDraft, 'consent' | 'attachments'>
type ApplicationFields = Omit<TaskApplicationDraft, 'consent' | 'attachments'>

export type Submission = SubmissionDetails &
  (
    | { kind: 'feedback'; fields: FeedbackFields }
    | { kind: 'task_application'; fields: ApplicationFields }
  )

export interface History {
  items: {
    id: string
    previousStatus: Status
    status: Status
    changedAt: string
    actor: AdminUser
  }[]
}

const feedbackLabels = {
  organization: 'Организация',
  name: 'Имя',
  phone: 'Телефон',
  email: 'Электронная почта',
  message: 'Текст обращения',
} satisfies Record<keyof FeedbackFields, string>

const applicationLabels = {
  organization: 'Организация',
  source: 'Источник задачи',
  department: 'Кафедра',
  projectName: 'Название проекта',
  projectDescription: 'Описание проекта и роль команды',
  projectUrl: 'Ссылка на проект на добро.рф',
  audience: 'Целевая аудитория',
  beneficiaryCount: 'Количество благополучателей',
  mechanism: 'Механизм выполнения задачи',
  deliverable: 'Желаемый результат',
  skills: 'Навыки студентов',
  disciplines: 'Направления обучения',
  startDate: 'Дата начала',
  endDate: 'Дата окончания',
  surname: 'Фамилия',
  name: 'Имя',
  patronymic: 'Отчество',
  noPatronymic: 'Отчество отсутствует',
  phone: 'Телефон',
  email: 'Электронная почта',
  extraInfo: 'Дополнительная информация',
} satisfies Record<keyof ApplicationFields, string>

const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
const number = new Intl.NumberFormat('ru-RU')

export function formatDateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateTime.format(date)
}

export function formatNumber(value: number) {
  return number.format(value)
}

export function formatBytes(value: number) {
  if (value >= 1024 ** 2) return formatNumber(Math.round((value / 1024 ** 2) * 10) / 10) + ' МиБ'
  if (value >= 1024) return formatNumber(Math.round((value / 1024) * 10) / 10) + ' КиБ'
  return formatNumber(value) + ' Б'
}

function displayValue(value: unknown) {
  if (typeof value === 'boolean') return value ? 'Да' : 'Нет'
  if (typeof value === 'number') return formatNumber(value)
  return typeof value === 'string' && value.trim() ? value : '—'
}

export function describeFields(submission: Submission) {
  const fields: Record<string, unknown> = submission.fields
  const labels = submission.kind === 'feedback' ? feedbackLabels : applicationLabels
  return Object.entries(labels).map(([field, label]) => {
    const raw = fields[field]
    const value =
      field === 'source'
        ? (taskSourceOptions.find(({ value }) => value === raw)?.label ?? raw)
        : raw
    return { label, value: displayValue(value) }
  })
}
