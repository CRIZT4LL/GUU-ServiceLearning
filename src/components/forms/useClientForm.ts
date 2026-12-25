import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isFormControl, validateControl } from './fieldValidation'
import type { FormControl } from './fieldValidation'
import type { FormErrors } from './formModel'

type ValidateForm = (data: FormData) => FormErrors

export function useClientForm(validate: ValidateForm) {
  const [errors, setErrors] = useState<FormErrors>({})
  const [notice, setNotice] = useState('')
  const invalidToFocus = useRef<FormControl | null>(null)

  useEffect(() => {
    invalidToFocus.current?.focus()
    invalidToFocus.current = null
  }, [errors])

  function clearFieldError(...names: string[]) {
    setNotice('')
    setErrors((previous) => {
      if (!names.some((name) => previous[name])) return previous

      const next = { ...previous }
      for (const name of names) delete next[name]
      return next
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const additionalErrors = validate(new FormData(event.currentTarget))
    const nextErrors: Record<string, string> = {}
    let firstInvalid: FormControl | undefined

    for (const control of Array.from(event.currentTarget.elements)) {
      if (!isFormControl(control) || !control.name || !control.willValidate) continue

      const error = additionalErrors[control.name] ?? validateControl(control)
      if (!error) continue

      nextErrors[control.name] = error
      firstInvalid ??= control
    }

    invalidToFocus.current = firstInvalid ?? null
    setErrors(nextErrors)
    setNotice(
      firstInvalid
        ? 'Проверьте отмеченные поля.'
        : 'Данные не отправлены. Серверная часть пока не подключена.',
    )
  }

  return { errors, notice, clearFieldError, handleSubmit }
}
