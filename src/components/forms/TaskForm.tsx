import { useId, useState } from 'react'
import {
  ConsentField,
  emailField,
  FileField,
  FormControls,
  FormField,
  FormNotice,
  FormSubmit,
  organizationField,
  phoneField,
  RequiredMark,
} from './FormFields'
import type { FieldDefinition } from './FormFields'
import {
  getEndDateBounds,
  readTaskApplicationDraft,
  requiresProjectUrl,
  taskSourceOptions,
  validateTaskApplicationDraft,
} from './formModel'
import type { TaskSource } from './formModel'
import { useClientForm } from './useClientForm'
import styles from './TaskForm.module.css'

const projectFields: FieldDefinition[] = [
  { name: 'department', label: 'Название кафедры', required: true },
  { name: 'projectName', label: 'Название проекта', required: true },
  {
    name: 'projectDescription',
    label: 'Описание проекта и роль команды в нем',
    type: 'textarea',
    required: true,
  },
]

const projectDetails: FieldDefinition[] = [
  {
    name: 'audience',
    label: 'Описание целевой аудитории благополучателей решаемой социальной задачи',
    type: 'textarea',
    required: true,
  },
  {
    name: 'beneficiaryCount',
    label: 'Ожидаемое количество благополучателей',
    type: 'number',
    min: 0,
    required: true,
  },
  {
    name: 'mechanism',
    label: 'Предлагаемый механизм действий в ходе выполнения социальной задачи',
    type: 'textarea',
    required: true,
  },
  {
    name: 'deliverable',
    label: 'Желаемый продукт по итогам выполнения социальной задачи',
    type: 'textarea',
    required: true,
  },
  {
    name: 'skills',
    label: 'Какие навыки приобретут студенты при реализации проекта?',
    type: 'textarea',
    required: true,
  },
  {
    name: 'disciplines',
    label: 'Предлагаемые направления обучения студентов',
    type: 'textarea',
    required: true,
  },
]

const contactFields: FieldDefinition[] = [
  phoneField,
  emailField,
  { name: 'extraInfo', label: 'Дополнительная информация', type: 'textarea', required: true },
]

const dates: FieldDefinition[] = [
  { name: 'startDate', label: 'Дата начала', type: 'date', required: true },
  { name: 'endDate', label: 'Дата окончания', type: 'date', required: true },
]

export function TaskForm() {
  const id = useId()
  const [source, setSource] = useState<TaskSource | null>(null)
  const [noPatronymic, setNoPatronymic] = useState(false)
  const [startDate, setStartDate] = useState('')
  const { errors, notice, pending, clearFieldError, handleSubmit } = useClientForm({
    endpoint: '/api/v1/task-applications',
    readDraft: readTaskApplicationDraft,
    validate: validateTaskApplicationDraft,
    successNotice: 'Ваша заявка сохранена.',
  })

  function resetControlledFields() {
    setSource(null)
    setNoPatronymic(false)
    setStartDate('')
  }

  function fieldControl(field: FieldDefinition, disabled = false) {
    return (
      <FormField
        disabled={disabled}
        error={errors[field.name]}
        field={field}
        key={field.name}
        onChange={() => clearFieldError(field.name)}
      />
    )
  }

  return (
    <form
      aria-label="Заявка на реализацию социальной задачи"
      className={styles.form}
      noValidate
      onReset={resetControlledFields}
      onSubmit={handleSubmit}
    >
      <FormControls pending={pending}>
        {fieldControl(organizationField)}
        <fieldset
          aria-describedby={
            errors.source ? `${id}-source-hint ${id}-source-error` : `${id}-source-hint`
          }
          className={styles.group}
        >
          <legend>
            Источник задачи
            <RequiredMark />
          </legend>
          <div className={styles.options}>
            {taskSourceOptions.map(({ value, label }) => (
              <label className={styles.option} key={value}>
                <input
                  aria-invalid={errors.source ? true : undefined}
                  checked={source === value}
                  name="source"
                  onChange={() => {
                    setSource(value)
                    clearFieldError('source', 'projectUrl')
                  }}
                  required
                  type="radio"
                  value={value}
                />
                {label}
              </label>
            ))}
          </div>
          {errors.source && (
            <p className={styles.error} id={`${id}-source-error`}>
              {errors.source}
            </p>
          )}
          <p className={styles.hint} id={`${id}-source-hint`}>
            Социальным партнёром в рамках Программы является заказчик, который формулирует и
            предоставляет социальную задачу. Он может быть как внутренним (ГУУ и его структурные
            подразделения), так и внешним.
            <br />
            В роли внешних заказчиков выступают:
            <br />
            некоммерческие организации любых юридических форм;
            <br />
            органы государственной и муниципальной власти;
            <br />
            социальные предприниматели и бизнес, реализующий программы корпоративной социальной
            ответственности и устойчивого развития.
          </p>
        </fieldset>
        {projectFields.map((field) => fieldControl(field))}
        <FileField error={errors.attachments} onChange={() => clearFieldError('attachments')} />
        {fieldControl({
          name: 'projectUrl',
          label: 'Ссылка на проект на добро.рф',
          type: 'url',
          required: requiresProjectUrl(source),
        })}
        {projectDetails.map((field) => fieldControl(field))}
        <fieldset aria-describedby={`${id}-project-period`} className={styles.group}>
          <legend>
            Период осуществления проектной деятельности
            <RequiredMark />
          </legend>
          <div className={styles.dates}>
            {dates.map((field) => (
              <FormField
                error={errors[field.name]}
                field={
                  field.name === 'endDate' ? { ...field, ...getEndDateBounds(startDate) } : field
                }
                key={field.name}
                onChange={(value) => {
                  if (field.name === 'startDate') setStartDate(value)
                  clearFieldError('startDate', 'endDate')
                }}
                showLabel
              />
            ))}
          </div>
          <p className={styles.hint} id={`${id}-project-period`}>
            Для осеннего семестра проект не может начинаться раньше 25 сентября и оканчиваться
            позднее 5 декабря.
            <br />
            Для весеннего семестра проект не может начинаться раньше 9 февраля и оканчиваться
            позднее 25 мая.
          </p>
        </fieldset>
        {fieldControl({
          name: 'surname',
          label: 'Фамилия',
          autoComplete: 'family-name',
          required: true,
        })}
        {fieldControl({ name: 'name', label: 'Имя', autoComplete: 'given-name', required: true })}
        {fieldControl(
          {
            name: 'patronymic',
            label: 'Отчество',
            autoComplete: 'additional-name',
            required: true,
          },
          noPatronymic,
        )}
        <label className={styles.option}>
          <input
            checked={noPatronymic}
            name="noPatronymic"
            onChange={(event) => {
              setNoPatronymic(event.target.checked)
              clearFieldError('patronymic')
            }}
            type="checkbox"
          />
          Нет отчества
        </label>
        {contactFields.map((field) => fieldControl(field))}
        <ConsentField error={errors.consent} onChange={() => clearFieldError('consent')} />
        <FormSubmit label="Оставить обращение" outline />
      </FormControls>
      <FormNotice notice={notice} />
    </form>
  )
}
