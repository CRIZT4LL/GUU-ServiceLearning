import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { legalDocuments } from '../../data/documents'
import type { FormAttachment } from './formModel'
import styles from './FormFields.module.css'

export const applicationIntro =
  'Оставьте заявку и администратор проектного офиса по реализации программы «Обучение служением» свяжется с вами в ближайшее время для уточнения всех деталей.'

export interface FieldDefinition {
  name: string
  label: string
  placeholder?: string
  type?: 'text' | 'tel' | 'email' | 'url' | 'number' | 'date' | 'textarea'
  autoComplete?: string
  min?: number | string
  max?: number | string
  required?: boolean
}

export const organizationField: FieldDefinition = {
  name: 'organization',
  label: 'Организация (полное юридическое наименование)',
  autoComplete: 'organization',
  required: true,
}

export const phoneField: FieldDefinition = {
  name: 'phone',
  label: 'Контактный телефон',
  placeholder: '+7 (900) 000-00-00',
  type: 'tel',
  autoComplete: 'tel',
  required: true,
}

export const emailField: FieldDefinition = {
  name: 'email',
  label: 'Эл. почта',
  type: 'email',
  autoComplete: 'email',
  required: true,
}

interface FormFieldProps {
  field: FieldDefinition
  disabled?: boolean
  error?: string
  showLabel?: boolean
  onChange: (value: string) => void
}

export function FormField({
  field,
  disabled = false,
  error,
  showLabel = false,
  onChange,
}: FormFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const required = field.required && !disabled
  const placeholder = field.placeholder ?? field.label
  const inputProps = {
    autoComplete: field.autoComplete,
    className: styles.input,
    disabled,
    id,
    name: field.name,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.currentTarget.value),
    placeholder: required ? `${placeholder}*` : placeholder,
    required,
    'aria-describedby': error ? errorId : undefined,
    'aria-invalid': error ? true : undefined,
    'data-placeholder-label': field.placeholder === undefined ? 'true' : undefined,
  }

  return (
    <div className={styles.field}>
      <label className={showLabel ? styles.label : styles.mobileLabel} htmlFor={id}>
        {field.label}
        {required && <RequiredMark />}
      </label>
      {field.type === 'textarea' ? (
        <textarea {...inputProps} className={`${styles.input} ${styles.textarea}`} rows={3} />
      ) : (
        <input {...inputProps} min={field.min} max={field.max} type={field.type ?? 'text'} />
      )}
      {error && (
        <span className={styles.error} id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

export function RequiredMark() {
  return (
    <span aria-hidden="true" className={styles.required}>
      *
    </span>
  )
}

interface FileFieldProps {
  label?: string
  error?: string
  onChange: () => void
}

export function FileField({ label = 'Прикрепить файлы', error, onChange }: FileFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<FormAttachment[]>([])

  useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return

    function clearFiles() {
      setFiles([])
    }

    form.addEventListener('reset', clearFiles)
    return () => form.removeEventListener('reset', clearFiles)
  }, [])

  function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const selection = Array.from(event.currentTarget.files ?? [])
    setFiles(selection)
    onChange()
  }

  function removeFile(index: number) {
    const input = inputRef.current
    if (!input) return

    const remaining = files.filter((_, position) => position !== index)
    const selection = new DataTransfer()
    remaining.forEach((file) => selection.items.add(file))
    input.files = selection.files
    setFiles(remaining)
    onChange()
    input.focus()
  }

  return (
    <div className={styles.files}>
      <div className={styles.fileControl}>
        <input
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
          className={styles.visuallyHidden}
          id={id}
          multiple
          name="attachments"
          onChange={selectFiles}
          ref={inputRef}
          type="file"
        />
        <label className={styles.fileLabel} htmlFor={id}>
          <span aria-hidden="true" className={styles.fileMark}>
            +
          </span>
          {label}
        </label>
      </div>
      {files.length > 0 && (
        <ul className={styles.fileList} aria-label="Прикреплённые файлы">
          {files.map((file, index) => (
            <li className={styles.file} key={`${file.name}-${file.lastModified}-${index}`}>
              <span>{file.name}</span>
              <button
                aria-label={`Удалить файл ${file.name}`}
                className={styles.removeFile}
                onClick={() => removeFile(index)}
                type="button"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <span className={styles.error} id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

interface ConsentFieldProps {
  error?: string
  onChange: () => void
}

const availableLegalDocuments = [legalDocuments.consent, legalDocuments.privacy].filter(
  (document) => document.href,
)

export function ConsentField({ error, onChange }: ConsentFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const documentsId = `${id}-documents`
  const descriptions = [
    error ? errorId : undefined,
    availableLegalDocuments.length ? documentsId : undefined,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={styles.field}>
      <label className={styles.consent} htmlFor={id}>
        <input
          aria-describedby={descriptions || undefined}
          aria-invalid={error ? true : undefined}
          id={id}
          name="consent"
          onChange={onChange}
          required
          type="checkbox"
        />
        <span>
          Я даю свое согласие на обработку персональных данных на условиях Политики
          конфиденциальности
        </span>
      </label>
      {availableLegalDocuments.length > 0 && (
        <ul className={styles.consentDocuments} id={documentsId}>
          {availableLegalDocuments.map((document) => (
            <li key={document.id}>
              <a href={document.href}>{document.title}</a>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <span className={styles.error} id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

export function FormSubmit({ label, outline = false }: { label: string; outline?: boolean }) {
  return (
    <button
      className={outline ? `${styles.submit} ${styles.outline}` : styles.submit}
      type="submit"
    >
      <span aria-hidden="true" className={styles.arrow} />
      {label}
    </button>
  )
}

export function FormNotice({ notice }: { notice: string }) {
  return (
    <div className={styles.notice} role="status" aria-live="polite">
      {notice}
    </div>
  )
}

export function FormControls({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <fieldset aria-busy={pending} className={styles.controls} disabled={pending}>
      {children}
    </fieldset>
  )
}
