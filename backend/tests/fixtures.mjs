export const feedbackDraft = {
  organization: 'Тестовая организация',
  name: 'Пользователь Тест',
  phone: '+7 (000) 000-00-00',
  email: 'sample@example.test',
  message: 'Синтетическое обращение для проверки API.',
  consent: true,
}

export const taskDraft = {
  organization: feedbackDraft.organization,
  name: feedbackDraft.name,
  phone: feedbackDraft.phone,
  email: feedbackDraft.email,
  consent: true,
  source: 'department-partner',
  department: 'Тестовая кафедра',
  projectName: 'Учебный пример',
  projectDescription: 'Описание синтетической задачи.',
  projectUrl: '',
  audience: 'Условная группа участников.',
  beneficiaryCount: 0,
  mechanism: 'Провести тестовую встречу.',
  deliverable: 'Пример протокола.',
  skills: 'Обработка тестовых данных.',
  disciplines: 'Учебная дисциплина.',
  startDate: '2028-02-09',
  endDate: '2028-05-25',
  surname: 'Тестов',
  patronymic: null,
  noPatronymic: true,
  extraInfo: 'Синтетические данные.',
}

function makePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] >>',
  ]
  let document = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = document.length
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })

  const start = document.length
  document += 'xref\n0 4\n0000000000 65535 f \n'
  document += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  document += `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`
  return Buffer.from(document, 'ascii')
}

export const pdfBytes = makePdf()

export function pdfAttachment(name = 'example.pdf') {
  return new File([pdfBytes], name, { type: 'application/pdf' })
}

export function submissionForm(data, files = []) {
  const form = new FormData()
  form.append('data', JSON.stringify(data))
  for (const file of files) form.append('attachments', file)
  return form
}

export async function multipartBody(form) {
  const request = new Request('http://127.0.0.1/', { method: 'POST', body: form })
  return {
    headers: { 'content-type': request.headers.get('content-type') },
    payload: Buffer.from(await request.arrayBuffer()),
  }
}

export async function postSubmission(app, url, data, files = []) {
  return app.inject({ method: 'POST', url, ...(await multipartBody(submissionForm(data, files))) })
}
