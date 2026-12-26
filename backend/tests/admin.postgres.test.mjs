import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import { Pool } from 'pg'
import { hashPassword } from '../src/admin/auth/password.ts'
import { createApp } from '../src/app.ts'
import { readAppConfig } from '../src/config.ts'
import { migrate } from '../src/db/migrations.ts'
import { createSubmissionRepository } from '../src/repositories/submissions.ts'
import { feedbackDraft, pdfAttachment, pdfBytes, postSubmission, taskDraft } from './fixtures.mjs'

const uiOrigin = 'http://127.0.0.1:5173'
const adminApi = '/api/v1/admin'
const schema = 'guu_admin_test_' + randomUUID().replaceAll('-', '')
const username = 'fixture.operator'
const password = randomBytes(24).toString('base64url')
const invalidPassword = randomBytes(24).toString('base64url')
const originalFilename = 'пример отчёта.pdf'
const loginHeaders = { origin: uiOrigin, 'x-admin-request': '1' }
const config = readAppConfig({ ADMIN_COOKIE_SECURE: 'true', API_ALLOWED_ORIGINS: uiOrigin })

let adminPool
let pool
let app
let applied
let userId
let originalId
let recentId
let taskId
let attachmentId
let schemaCreated = false
let nextAddress = 10
let session

before(async () => {
  const connectionString = process.env.TEST_DATABASE_URL
  assert.ok(connectionString, 'Set TEST_DATABASE_URL to a dedicated local test database.')
  const hostname = new URL(connectionString).hostname
  assert.ok(
    ['127.0.0.1', 'localhost', '[::1]'].includes(hostname),
    'Use a local PostgreSQL test DB.',
  )
  adminPool = new Pool({ connectionString, connectionTimeoutMillis: 2500 })
  await adminPool.query(`CREATE SCHEMA "${schema}"`)
  schemaCreated = true
  pool = new Pool({
    connectionString,
    options: '-c search_path=' + schema,
    connectionTimeoutMillis: 2500,
  })

  const originalMigration = '001_create_submissions.sql'
  await pool.query(
    await readFile(new URL('../migrations/' + originalMigration, import.meta.url), 'utf8'),
  )
  await pool.query(`
    CREATE TABLE schema_migrations (
      version integer PRIMARY KEY,
      filename text NOT NULL UNIQUE,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `)
  await pool.query('INSERT INTO schema_migrations (version, filename) VALUES (1, $1)', [
    originalMigration,
  ])

  const repository = createSubmissionRepository(pool)
  const publicApp = await createApp(config, repository)
  try {
    const response = await postSubmission(
      publicApp,
      '/api/v1/feedback',
      { ...feedbackDraft, organization: 'Первый учебный пример' },
      [pdfAttachment(originalFilename)],
    )
    assert.equal(response.statusCode, 201)
    originalId = response.json().id
  } finally {
    await publicApp.close()
  }
  await pool.query('UPDATE submissions SET created_at = $1 WHERE id = $2', [
    '2024-01-02T03:04:05Z',
    originalId,
  ])
  const originalAttachment = await pool.query(
    'SELECT id FROM attachments WHERE submission_id = $1',
    [originalId],
  )
  attachmentId = originalAttachment.rows[0].id

  applied = await migrate(pool)
  const administrator = await pool.query(
    'INSERT INTO admin_users (username, password_hash) VALUES ($1, $2) RETURNING id',
    [username, await hashPassword(password)],
  )
  userId = administrator.rows[0].id
  app = await createApp(config, repository, false, pool)
  const recent = await postSubmission(app, '/api/v1/feedback', {
    ...feedbackDraft,
    organization: 'Второй синтетический пример',
  })
  const task = await postSubmission(app, '/api/v1/task-applications', taskDraft)
  assert.equal(recent.statusCode, 201)
  assert.equal(task.statusCode, 201)
  recentId = recent.json().id
  taskId = task.json().id
})

after(async () => {
  await app?.close()
  await pool?.end()
  try {
    if (schemaCreated) await adminPool.query(`DROP SCHEMA "${schema}" CASCADE`)
  } finally {
    await adminPool?.end()
  }
})

function request(path, options = {}) {
  return app.inject({ url: adminApi + path, ...options })
}

function login({ user = username, credential = password, headers = loginHeaders, address } = {}) {
  return request('/login', {
    method: 'POST',
    remoteAddress: address ?? '127.0.0.' + nextAddress++,
    headers,
    payload: { username: user, password: credential },
  })
}

function cookieString(response) {
  const cookies = response.headers['set-cookie']
  const value = Array.isArray(cookies) ? cookies[0] : cookies
  assert.ok(typeof value === 'string', 'Session cookie is present')
  return value
}

async function authenticate() {
  const response = await login()
  assert.equal(response.statusCode, 200)
  const cookie = cookieString(response).split(';')[0]
  const { csrfToken } = response.json()
  assert.ok(typeof csrfToken === 'string' && csrfToken.length >= 32, 'Session has a CSRF token')
  return { cookie, csrfToken }
}

function authorized(path, options = {}, identity = session) {
  return request(path, {
    ...options,
    headers: { cookie: identity.cookie, ...options.headers },
  })
}

function changeStatus(status, identity = session) {
  return authorized(
    '/submissions/' + originalId + '/status',
    {
      method: 'PATCH',
      headers: { origin: uiOrigin, 'x-csrf-token': identity.csrfToken },
      payload: { status },
    },
    identity,
  )
}

test('additive migrations preserve a submitted record, exact attachment and consent', async () => {
  assert.equal(applied.length, 2)
  assert.ok(applied.every((name) => /^(002|003)_/.test(name)))
  assert.deepEqual(await migrate(pool), [])
  const legacy = await pool.query(
    `SELECT s.status, s.created_at, f.message, c.accepted, a.id, a.content
       FROM submissions s JOIN feedback f ON f.submission_id = s.id
       JOIN consents c ON c.submission_id = s.id JOIN attachments a ON a.submission_id = s.id
      WHERE s.id = $1`,
    [originalId],
  )
  assert.equal(legacy.rowCount, 1)
  assert.equal(legacy.rows[0].id, attachmentId)
  assert.equal(legacy.rows[0].status, 'new')
  assert.equal(legacy.rows[0].message, feedbackDraft.message)
  assert.equal(legacy.rows[0].accepted, true)
  assert.equal(legacy.rows[0].created_at.toISOString(), '2024-01-02T03:04:05.000Z')
  assert.ok(legacy.rows[0].content.equals(pdfBytes))
})

test('every administrative data endpoint requires a current session', async () => {
  const detail = '/submissions/' + originalId
  for (const [url, method] of [
    ['/session', 'GET'],
    ['/stats', 'GET'],
    ['/submissions?kind=feedback', 'GET'],
    [detail, 'GET'],
    [detail + '/history', 'GET'],
    [detail + '/status', 'PATCH'],
    [detail + '/attachments/' + attachmentId, 'GET'],
    ['/logout', 'POST'],
  ]) {
    const response = await request(url, {
      method,
      ...(method === 'PATCH' ? { payload: { status: 'processed' } } : {}),
    })
    assert.equal(response.statusCode, 401, method + ' ' + url)
    assert.equal(response.headers['cache-control'], 'no-store')
  }
})

test('login is generic on bad credentials, requires origin, and issues a protected session only on success', async () => {
  const foreign = await login({
    headers: { ...loginHeaders, origin: 'https://other.example.test' },
  })
  assert.equal(foreign.statusCode, 403)
  assert.equal((await login({ headers: { origin: uiOrigin } })).statusCode, 403)
  assert.equal((await login({ headers: { 'x-admin-request': '1' } })).statusCode, 403)

  const incorrect = await login({ credential: invalidPassword })
  const unknown = await login({ user: 'missing.operator', credential: invalidPassword })
  assert.equal(incorrect.statusCode, 401)
  assert.equal(unknown.statusCode, 401)
  assert.deepEqual(incorrect.json(), unknown.json())
  assert.equal(incorrect.headers['set-cookie'], undefined)

  const correct = await login({ user: username.toUpperCase() })
  assert.equal(correct.statusCode, 200)
  const header = cookieString(correct)
  for (const attribute of [
    'HttpOnly',
    'Secure',
    'SameSite=Strict',
    'Path=/api/v1/admin',
    'Max-Age=28800',
  ]) {
    assert.ok(header.toLowerCase().includes(attribute.toLowerCase()), 'Cookie has ' + attribute)
  }
  assert.ok(!/(?:^|;\s*)Domain=/iu.test(header), 'Cookie is host only')
  const { user, csrfToken, expiresAt } = correct.json()
  assert.deepEqual(user, { id: userId, username })
  assert.ok(Date.parse(expiresAt) > Date.now(), 'Session has a future expiration')
  session = { cookie: header.split(';')[0], csrfToken }
  const response = await authorized('/session')
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json().user, user)
  assert.ok(response.json().csrfToken === csrfToken, 'Session CSRF token matches')
  const stored = await pool.query(
    "SELECT encode(token_hash, 'hex') AS hash FROM admin_sessions WHERE user_id = $1",
    [userId],
  )
  assert.ok(
    stored.rows[0].hash?.length === 64 && !session.cookie.includes(stored.rows[0].hash),
    'Only a session digest is stored',
  )
})

test('admin mutations require an approved origin and the token for the current session', async () => {
  for (const headers of [
    { origin: uiOrigin },
    { origin: uiOrigin, 'x-csrf-token': 'invalid-token' },
    { 'x-csrf-token': session.csrfToken },
    { origin: 'https://other.example.test', 'x-csrf-token': session.csrfToken },
  ]) {
    const response = await authorized('/submissions/' + originalId + '/status', {
      method: 'PATCH',
      headers,
      payload: { status: 'processed' },
    })
    assert.equal(response.statusCode, 403)
  }
  const otherSession = await authenticate()
  const crossSession = await changeStatus('processed', {
    cookie: session.cookie,
    csrfToken: otherSession.csrfToken,
  })
  assert.equal(crossSession.statusCode, 403)
  const response = await authorized('/submissions/' + originalId)
  assert.equal(response.json().status, 'new')
})

test('overview aggregates real rows and list supports substring, kind, status, ordering and pages', async () => {
  const stats = await authorized('/stats')
  assert.equal(stats.statusCode, 200)
  for (const [key, count] of Object.entries({
    taskApplications: 1,
    feedback: 2,
    new: 3,
    inProgress: 0,
    processed: 0,
  })) {
    assert.equal(stats.json()[key], count, key)
  }
  const newest = await authorized('/submissions?kind=feedback&sort=newest&page=1&pageSize=1')
  assert.equal(newest.statusCode, 200)
  assert.deepEqual(
    [newest.json().total, newest.json().page, newest.json().pageSize, newest.json().items[0].id],
    [2, 1, 1, recentId],
  )
  const second = await authorized('/submissions?kind=feedback&sort=newest&page=2&pageSize=1')
  assert.equal(second.json().items[0].id, originalId)
  const oldest = await authorized('/submissions?kind=feedback&sort=oldest')
  assert.deepEqual(
    oldest.json().items.map(({ id }) => id),
    [originalId, recentId],
  )
  const search = await authorized(
    '/submissions?kind=feedback&status=new&q=' + encodeURIComponent('СИНТЕТИЧЕСКИЙ'),
  )
  assert.deepEqual(
    search.json().items.map(({ id }) => id),
    [recentId],
  )
  const tasks = await authorized('/submissions?kind=task_application')
  assert.deepEqual(
    tasks.json().items.map(({ id }) => id),
    [taskId],
  )
  const filteredOut = await authorized('/submissions?kind=feedback&status=archived')
  assert.equal(filteredOut.json().total, 0)
  const invalid = await authorized('/submissions?kind=feedback&pageSize=10000')
  assert.ok([400, 422].includes(invalid.statusCode))
})

test('detail includes all stored form fields and a submission-scoped protected file download', async () => {
  const feedback = await authorized('/submissions/' + originalId)
  assert.equal(feedback.statusCode, 200)
  const { attachments, fields, consent } = feedback.json()
  assert.equal(fields.message, feedbackDraft.message)
  assert.equal(fields.phone, feedbackDraft.phone)
  assert.equal(fields.email, feedbackDraft.email)
  assert.equal(consent.accepted, true)
  assert.deepEqual(attachments, [
    {
      id: attachmentId,
      originalName: originalFilename,
      mediaType: 'application/pdf',
      sizeBytes: pdfBytes.length,
    },
  ])

  const task = await authorized('/submissions/' + taskId)
  assert.equal(task.statusCode, 200)
  const expected = { ...taskDraft }
  delete expected.consent
  for (const [field, value] of Object.entries(expected)) {
    assert.equal(task.json().fields[field] ?? '', value ?? '', field)
  }
  const file = await authorized('/submissions/' + originalId + '/attachments/' + attachmentId)
  assert.equal(file.statusCode, 200)
  assert.equal(file.headers['content-type'], 'application/pdf')
  assert.match(file.headers['content-disposition'], /^attachment;.*filename\*=UTF-8''/iu)
  assert.ok(file.headers['content-disposition'].includes(encodeURIComponent(originalFilename)))
  assert.equal(file.headers['x-content-type-options'], 'nosniff')
  assert.equal(file.headers['cache-control'], 'no-store')
  assert.ok(file.rawPayload.equals(pdfBytes))
  const outOfScope = await authorized('/submissions/' + taskId + '/attachments/' + attachmentId)
  assert.equal(outOfScope.statusCode, 404)
})

test('status changes are atomic, audited with actor and time, and reject invalid states', async () => {
  const idPath = '/submissions/' + originalId
  const unusedHistory = await authorized(idPath + '/history')
  assert.deepEqual(unusedHistory.json().items, [])
  for (const status of ['in_progress', 'processed', 'processed', 'archived']) {
    const change = await changeStatus(status)
    assert.equal(change.statusCode, 200)
    assert.deepEqual(change.json(), { status })
  }
  const invalid = await changeStatus('deleted')
  assert.ok([400, 422].includes(invalid.statusCode))
  const history = await authorized(idPath + '/history')
  assert.equal(history.statusCode, 200)
  const audit = history
    .json()
    .items.sort((a, b) => Date.parse(a.changedAt) - Date.parse(b.changedAt))
  assert.deepEqual(
    audit.map(({ previousStatus, status }) => [previousStatus, status]),
    [
      ['new', 'in_progress'],
      ['in_progress', 'processed'],
      ['processed', 'archived'],
    ],
  )
  for (const event of audit) {
    assert.deepEqual(event.actor, { id: userId, username })
    assert.ok(Number.isFinite(Date.parse(event.changedAt)))
  }
  assert.equal((await authorized(idPath)).json().status, 'archived')
  const list = await authorized('/submissions?kind=feedback&status=archived')
  assert.deepEqual(
    list.json().items.map(({ id }) => id),
    [originalId],
  )
})

test('expired or logged out sessions cannot be reused', async () => {
  const expired = await authenticate()
  await pool.query(
    `UPDATE admin_sessions
        SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour'
      WHERE user_id = $1`,
    [userId],
  )
  assert.equal((await authorized('/session', {}, expired)).statusCode, 401)
  assert.equal((await authorized('/stats', {}, expired)).statusCode, 401)

  const active = await authenticate()
  const logout = await authorized(
    '/logout',
    { method: 'POST', headers: { origin: uiOrigin, 'x-csrf-token': active.csrfToken } },
    active,
  )
  assert.equal(logout.statusCode, 204)
  assert.ok(
    cookieString(logout).toLowerCase().includes('max-age=0'),
    'Logout clears the session cookie',
  )
  assert.equal((await authorized('/session', {}, active)).statusCode, 401)
})

test('rate limits repeated login attempts by client IP and by normalized username', async () => {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await login({
      user: 'ip-rate-probe',
      credential: invalidPassword,
      address: '127.0.0.201',
    })
    assert.equal(response.statusCode, 401)
  }
  const blockedIp = await login({
    user: 'another.operator',
    credential: invalidPassword,
    address: '127.0.0.201',
  })
  assert.equal(blockedIp.statusCode, 429)

  for (let attempt = 0; attempt < 10; attempt++) {
    const response = await login({ user: 'username-rate-probe', credential: invalidPassword })
    assert.equal(response.statusCode, 401)
  }
  const blockedUser = await login({ user: 'USERNAME-RATE-PROBE', credential: invalidPassword })
  assert.equal(blockedUser.statusCode, 429)
})
