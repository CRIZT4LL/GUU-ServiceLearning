export type FormControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export function isFormControl(element: Element): element is FormControl {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  )
}

export function validateControl(control: FormControl) {
  const { validity, type } = control
  if (type === 'checkbox' && validity.valueMissing) {
    return 'Подтвердите согласие на обработку персональных данных.'
  }

  if (type === 'radio' && validity.valueMissing) {
    return 'Выберите один из вариантов.'
  }

  if (
    type === 'number' &&
    (validity.badInput || validity.rangeUnderflow || validity.stepMismatch)
  ) {
    return 'Введите целое неотрицательное число.'
  }

  if (validity.valueMissing || (control.required && !control.value.trim())) {
    return 'Заполните это поле.'
  }

  if (type === 'email' && validity.typeMismatch) {
    return 'Введите корректный адрес электронной почты.'
  }

  if (!validity.valid) {
    return 'Проверьте значение этого поля.'
  }
}
