import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isFormControl, validateControl } from './fieldValidation'
import type { FormControl } from './fieldValidation'
import { connectionNotice, submitForm } from './formApi'
import type { FormEndpoint } from './formApi'
import type { FormAttachment, FormErrors } from './formModel'

interface ClientFormOptions<Draft> {
  endpoint: FormEndpoint
  readDraft: (data: FormData) => Draft
  validate: (draft: Draft) => FormErrors
  successNotice: string
}

export function useClientForm<Draft extends { attachments: readonly FormAttachment[] }>({
  endpoint,
  readDraft,
  validate,
  successNotice,
}: ClientFormOptions<Draft>) {
  const [errors, setErrors] = useState<FormErrors>({})
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const invalidToFocus = useRef<FormControl | null>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => {
    if (pending) return
    invalidToFocus.current?.focus()
    invalidToFocus.current = null
  }, [errors, pending])

  useEffect(() => () => request.current?.abort(), [])

  function clearFieldError(...names: string[]) {
    setNotice('')
    setErrors((previous) => {
      if (!names.some((name) => previous[name])) return previous

      const next = { ...previous }
      for (const name of names) delete next[name]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

    const form = event.currentTarget
    const controls = Array.from(form.elements).filter(isFormControl)
    const draft = readDraft(new FormData(form))
    const additionalErrors = validate(draft)
    const nextErrors: Record<string, string> = {}

    for (const control of controls) {
      if (!control.name || !control.willValidate) continue
      const error = additionalErrors[control.name] ?? validateControl(control)
      if (error) nextErrors[control.name] = error
    }

    invalidToFocus.current = controls.find(({ name }) => nextErrors[name]) ?? null
    setErrors(nextErrors)
    if (invalidToFocus.current) {
      setNotice('Проверьте отмеченные поля.')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setNotice('Отправляем данные…')

    try {
      const result = await submitForm(endpoint, draft, controller.signal)
      if (controller.signal.aborted) return

      if (result.saved) {
        form.reset()
        setNotice(successNotice)
      } else {
        invalidToFocus.current =
          controls.find(({ name, disabled }) => !disabled && result.errors[name]) ?? null
        setErrors(result.errors)
        setNotice(result.notice)
      }
    } catch {
      if (!controller.signal.aborted) {
        setNotice(connectionNotice)
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return { errors, notice, pending, clearFieldError, handleSubmit }
}
