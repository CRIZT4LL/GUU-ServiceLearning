import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getEndDateBounds,
  readFeedbackDraft,
  readTaskApplicationDraft,
  requiresProjectUrl,
  validateFeedbackDraft,
  validateTaskApplicationDraft,
} from '../src/components/forms/formModel.ts'

function formData(entries) {
  const data = new FormData()
  for (const [name, value] of Object.entries(entries)) data.set(name, value)
  return data
}

function taskErrors(entries) {
  const data = formData({ source: 'department', ...entries })
  return validateTaskApplicationDraft(readTaskApplicationDraft(data))
}

test('Feedback draft contains named fields, consent and only selected attachments', () => {
  const data = formData({
    organization: '  Проверка  ',
    name: 'Тест',
    phone: '+7 (900) 000-00-00',
    email: 'qa@example.test',
    message: '  Тестовое обращение  ',
    consent: 'on',
  })
  const attachment = new File(['Пример'], 'notes.txt', { type: 'text/plain' })
  data.append('attachments', new File([], ''))
  data.append('attachments', attachment)
  data.append('unexpected', 'unused value')

  assert.deepEqual(readFeedbackDraft(data), {
    organization: 'Проверка',
    name: 'Тест',
    phone: '+7 (900) 000-00-00',
    email: 'qa@example.test',
    message: 'Тестовое обращение',
    consent: true,
    attachments: [attachment],
  })
})

test('Phone validation is shared between both forms', () => {
  const malformed = '8-900-ПРИМЕР'
  assert.equal(
    validateFeedbackDraft(readFeedbackDraft(formData({ phone: malformed }))).phone,
    'Введите корректный номер телефона.',
  )
  assert.equal(taskErrors({ phone: malformed }).phone, 'Введите корректный номер телефона.')
  assert.equal(taskErrors({ phone: '+7 (900) 000-00-00' }).phone, undefined)
})

test('Task source uses the documented local choices and patronymic opt-out', () => {
  const draft = readTaskApplicationDraft(
    formData({ source: 'department-partner', patronymic: 'Тестович', noPatronymic: 'on' }),
  )

  assert.equal(draft.source, 'department-partner')
  assert.equal(draft.noPatronymic, true)
  assert.equal(draft.patronymic, null)
  assert.match(taskErrors({ source: 'unrecognized' }).source, /Выберите/)
})

test('Current project link rule requires a link for the dobro.рф source, with HTTP or HTTPS', () => {
  assert.equal(requiresProjectUrl('dobro'), true)
  assert.equal(requiresProjectUrl('department'), false)
  assert.match(taskErrors({ source: 'dobro' }).projectUrl, /Укажите/)
  assert.equal(taskErrors({ source: 'department' }).projectUrl, undefined)
  assert.equal(
    taskErrors({ source: 'dobro', projectUrl: 'https://dobro.ru/project/1' }).projectUrl,
    undefined,
  )

  for (const invalid of ['file:///tmp/report.pdf', 'javascript:void(0)', 'https://']) {
    assert.match(taskErrors({ source: 'dobro', projectUrl: invalid }).projectUrl, /полный адрес/)
  }
})

test('Beneficiary count permits zero and rejects fractional, negative or unrepresentable values', () => {
  assert.equal(taskErrors({ beneficiaryCount: '0' }).beneficiaryCount, undefined)

  for (const invalid of ['-1', '1.5', 'Infinity', '9007199254740993']) {
    assert.match(
      taskErrors({ beneficiaryCount: invalid }).beneficiaryCount,
      /целое неотрицательное/,
    )
  }
})

test('Both semester boundaries are inclusive in native calendar bounds and task validation', () => {
  for (const [first, last] of [
    ['2027-02-09', '2027-05-25'],
    ['2026-09-25', '2026-12-05'],
  ]) {
    assert.deepEqual(getEndDateBounds(first), { min: first, max: last })
    assert.equal(taskErrors({ startDate: first, endDate: last }).startDate, undefined)
    assert.equal(taskErrors({ startDate: first, endDate: last }).endDate, undefined)
    assert.equal(taskErrors({ startDate: first, endDate: first }).endDate, undefined)
  }
})

test('Rejects an end before the start, differences in semester or year, and invalid calendar dates', () => {
  assert.match(taskErrors({ startDate: '2026-09-26', endDate: '2026-09-25' }).endDate, /не раньше/)
  assert.match(
    taskErrors({ startDate: '2026-02-09', endDate: '2026-09-25' }).endDate,
    /тот же семестр/,
  )
  assert.match(
    taskErrors({ startDate: '2026-09-25', endDate: '2027-12-05' }).endDate,
    /тот же семестр/,
  )
  assert.match(
    taskErrors({ startDate: '2026-09-24', endDate: '2026-12-05' }).startDate,
    /в пределах/,
  )
  assert.match(
    taskErrors({ startDate: '2026-09-25', endDate: '2026-12-06' }).endDate,
    /тот же семестр/,
  )
  assert.match(
    taskErrors({ startDate: '2026-02-29', endDate: '2026-05-25' }).startDate,
    /в пределах/,
  )
  assert.deepEqual(getEndDateBounds('2026-02-29'), {})
  assert.equal(getEndDateBounds('2028-02-29').max, '2028-05-25')
})
