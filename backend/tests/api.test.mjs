import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { createApp } from '../src/app.ts'
import { readAppConfig } from '../src/config.ts'
import {
  feedbackDraft,
  multipartBody,
  pdfAttachment,
  pdfBytes,
  postSubmission,
  submissionForm,
  taskDraft,
} from './fixtures.mjs'

const feedbackUrl = '/api/v1/feedback'
const taskUrl = '/api/v1/task-applications'
const healthUrl = '/api/v1/health'
const submissionId = 'c0effe88-4ee9-471e-b0f2-4c8b7b9cc9ae'

async function setup(t, env = {}, overrides = {}) {
  const saved = []
  const repository = {
    async checkHealth() {},
    async saveFeedback(data, attachments) {
      saved.push({ type: 'feedback', data, attachments })
      return submissionId
    },
    async saveTaskApplication(data, attachments) {
      saved.push({ type: 'task', data, attachments })
      return submissionId
    },
    ...overrides,
  }
  const app = await createApp(readAppConfig(env), repository)
  t.after(() => app.close())
  return { app, saved }
}

function pngChunk(type, body) {
  const chunk = Buffer.alloc(body.length + 12)
  chunk.writeUInt32BE(body.length)
  chunk.write(type, 4)
  body.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  return chunk
}

function samplePng() {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(1)
  header.writeUInt32BE(1, 4)
  header[8] = 8
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.from([0, 0]))),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

test('health and unknown routes use the documented response shapes', async (t) => {
  const { app } = await setup(t)
  const health = await app.inject(healthUrl)
  assert.equal(health.statusCode, 200)
  assert.deepEqual(health.json(), { status: 'ok' })
  assert.equal(health.headers['cache-control'], 'no-store')

  const unknown = await app.inject('/api/v1/attachments/example.pdf')
  assert.equal(unknown.statusCode, 404)
  assert.equal(unknown.json().code, 'NOT_FOUND')
})

test('feedback accepts multipart, trims fields and generates a new storage name per file', async (t) => {
  const { app, saved } = await setup(t)
  const files = [pdfAttachment('образец.pdf'), pdfAttachment('образец.pdf')]
  const response = await postSubmission(
    app,
    feedbackUrl,
    { ...feedbackDraft, name: '  Пользователь Тест  ' },
    files,
  )
  assert.equal(response.statusCode, 201)
  assert.deepEqual(response.json(), { id: submissionId })
  assert.deepEqual(saved[0].data, feedbackDraft)
  assert.equal(saved[0].attachments[0].originalName, 'образец.pdf')
  assert.deepEqual(saved[0].attachments[0].bytes, pdfBytes)
  assert.match(saved[0].attachments[0].storageName, /^[a-f0-9-]{36}\.pdf$/u)
  assert.notEqual(saved[0].attachments[0].storageName, saved[0].attachments[1].storageName)
})

test('task application accepts both inclusive semester boundaries and a zero count', async (t) => {
  const { app, saved } = await setup(t)
  assert.equal((await postSubmission(app, taskUrl, taskDraft)).statusCode, 201)
  const autumn = {
    ...taskDraft,
    source: 'dobro',
    projectUrl: 'https://example.test/task',
    startDate: '2028-09-25',
    endDate: '2028-12-05',
    noPatronymic: false,
    patronymic: 'Тестович',
  }
  assert.equal((await postSubmission(app, taskUrl, autumn)).statusCode, 201)
  assert.deepEqual(
    saved.map(({ data }) => data),
    [taskDraft, autumn],
  )
})

test('missing mandatory fields and consent return 422 keyed by field name', async (t) => {
  const { app, saved } = await setup(t)
  const feedback = await postSubmission(app, feedbackUrl, { consent: false })
  assert.equal(feedback.statusCode, 422)
  assert.deepEqual(
    Object.keys(feedback.json().fieldErrors).sort(),
    Object.keys(feedbackDraft).sort(),
  )
  const task = await postSubmission(app, taskUrl, {
    ...taskDraft,
    department: '',
    extraInfo: '',
    consent: false,
    noPatronymic: false,
  })
  assert.equal(task.statusCode, 422)
  assert.deepEqual(Object.keys(task.json().fieldErrors).sort(), [
    'consent',
    'department',
    'extraInfo',
    'patronymic',
  ])
  assert.equal(saved.length, 0)
})

test('server independently rejects invalid contact details, numbers, URL and dates', async (t) => {
  const { app, saved } = await setup(t)
  const feedback = await postSubmission(app, feedbackUrl, {
    ...feedbackDraft,
    phone: '000-а',
    email: 'incorrect',
  })
  assert.equal(feedback.statusCode, 422)
  assert.deepEqual(Object.keys(feedback.json().fieldErrors).sort(), ['email', 'phone'])
  const task = await postSubmission(app, taskUrl, {
    ...taskDraft,
    source: 'dobro',
    beneficiaryCount: 1.5,
    startDate: '2027-02-29',
    endDate: '2028-05-26',
  })
  assert.equal(task.statusCode, 422)
  assert.deepEqual(Object.keys(task.json().fieldErrors).sort(), [
    'beneficiaryCount',
    'endDate',
    'projectUrl',
    'startDate',
  ])
  for (const period of [
    { startDate: '2028-03-01', endDate: '2028-02-29' },
    { startDate: '2028-03-01', endDate: '2028-09-25' },
    { startDate: '2028-03-01', endDate: '2029-03-01' },
  ]) {
    const response = await postSubmission(app, taskUrl, { ...taskDraft, ...period })
    assert.equal(response.statusCode, 422)
    assert.ok(response.json().fieldErrors.endDate)
  }
  assert.equal(saved.length, 0)
})

test('malformed transport or repeated data does not become a submission', async (t) => {
  const { app, saved } = await setup(t)
  const invalidMediaType = await app.inject({
    method: 'POST',
    url: feedbackUrl,
    payload: feedbackDraft,
  })
  assert.equal(invalidMediaType.statusCode, 415)
  const invalidBody = await app.inject({
    method: 'POST',
    url: feedbackUrl,
    headers: { 'content-type': 'multipart/form-data; boundary=example' },
    payload: 'not-multipart',
  })
  assert.equal(invalidBody.statusCode, 400)
  assert.equal(invalidBody.json().code, 'INVALID_MULTIPART')

  const repeated = submissionForm(feedbackDraft)
  repeated.append('data', '{}')
  const duplicate = await app.inject({
    method: 'POST',
    url: feedbackUrl,
    ...(await multipartBody(repeated)),
  })
  assert.equal(duplicate.statusCode, 400)
  const malformedJson = new FormData()
  malformedJson.append('data', '{')
  const malformed = await app.inject({
    method: 'POST',
    url: feedbackUrl,
    ...(await multipartBody(malformedJson)),
  })
  assert.equal(malformed.statusCode, 400)
  assert.equal(malformed.json().code, 'INVALID_JSON')
  assert.equal(saved.length, 0)
})

test('declared media type alone is insufficient and truncated or unapproved files are rejected', async (t) => {
  const { app, saved } = await setup(t)
  const png = samplePng()
  const genuineFile = new File([png], 'sample.png', { type: 'application/octet-stream' })
  assert.equal(
    (await postSubmission(app, feedbackUrl, feedbackDraft, [genuineFile])).statusCode,
    201,
  )
  assert.equal(saved[0].attachments[0].mediaType, 'image/png')
  const invalidFiles = [
    new File(['mock'], 'sample.pdf', { type: 'application/pdf' }),
    new File([png.subarray(0, -6)], 'truncated.png', { type: 'image/png' }),
    new File([png], 'wrong.pdf', { type: 'application/pdf' }),
    new File(['<svg/>'], 'sample.svg', { type: 'image/svg+xml' }),
  ]
  for (const file of invalidFiles) {
    const response = await postSubmission(app, feedbackUrl, feedbackDraft, [file])
    assert.equal(response.statusCode, 422)
    assert.ok(response.json().fieldErrors.attachments)
  }
  assert.equal(saved.length, 1)
})

test('file count, per-file size, and aggregate body size are limited separately', async (t) => {
  const { app, saved } = await setup(t, { UPLOAD_MAX_FILES: '1', UPLOAD_MAX_FILE_BYTES: '512' })
  const count = await postSubmission(app, feedbackUrl, feedbackDraft, [
    pdfAttachment(),
    pdfAttachment(),
  ])
  assert.equal(count.statusCode, 413)
  assert.equal(count.json().code, 'TOO_MANY_FILES')
  const oversize = new File([Buffer.alloc(513)], 'oversize.pdf', { type: 'application/pdf' })
  const size = await postSubmission(app, feedbackUrl, feedbackDraft, [oversize])
  assert.equal(size.statusCode, 413)
  assert.equal(size.json().code, 'FILE_TOO_LARGE')
  const tooBig = await postSubmission(app, feedbackUrl, {
    ...feedbackDraft,
    message: 'x'.repeat(132_000),
  })
  assert.equal(tooBig.statusCode, 413)
  assert.equal(tooBig.json().code, 'PAYLOAD_TOO_LARGE')
  assert.equal(saved.length, 0)
})

test('CORS rejects foreign origins before a write and allows configured origins', async (t) => {
  const { app, saved } = await setup(t)
  const multipart = await multipartBody(submissionForm(feedbackDraft))
  const submit = (origin) =>
    app.inject({
      method: 'POST',
      url: feedbackUrl,
      ...multipart,
      headers: { ...multipart.headers, origin },
    })
  const foreign = await submit('https://unrelated.example.test')
  assert.equal(foreign.statusCode, 403)
  assert.equal(foreign.headers['access-control-allow-origin'], undefined)
  const allow = 'http://127.0.0.1:5173'
  const local = await submit(allow)
  assert.equal(local.statusCode, 201)
  assert.equal(local.headers['access-control-allow-origin'], allow)
  assert.equal(saved.length, 1)
})

test('the submission rate limit returns 429 and a standardized envelope', async (t) => {
  const { app, saved } = await setup(t, { API_RATE_LIMIT_PER_MINUTE: '1' })
  assert.equal((await postSubmission(app, feedbackUrl, feedbackDraft)).statusCode, 201)
  const next = await postSubmission(app, feedbackUrl, feedbackDraft)
  assert.equal(next.statusCode, 429)
  assert.equal(next.json().code, 'RATE_LIMITED')
  assert.ok(next.headers['retry-after'])
  assert.equal(saved.length, 1)
})

test('database failures yield 503 without leaking source exception or submitted data', async (t) => {
  async function unavailable() {
    throw new Error('test database diagnostics :: hidden')
  }
  const { app } = await setup(t, {}, { checkHealth: unavailable, saveFeedback: unavailable })
  const response = await postSubmission(app, feedbackUrl, feedbackDraft)
  assert.equal(response.statusCode, 503)
  assert.equal(response.json().code, 'DATABASE_UNAVAILABLE')
  assert.doesNotMatch(response.body, /hidden|sample@example\.test/u)
  const health = await app.inject(healthUrl)
  assert.equal(health.statusCode, 503)
  assert.equal(health.json().code, 'DATABASE_UNAVAILABLE')
})
