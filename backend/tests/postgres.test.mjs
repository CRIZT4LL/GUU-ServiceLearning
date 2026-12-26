import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { Pool } from 'pg'
import { createApp } from '../src/app.ts'
import { readAppConfig } from '../src/config.ts'
import { migrate } from '../src/db/migrations.ts'
import { createSubmissionRepository } from '../src/repositories/submissions.ts'
import { feedbackDraft, pdfAttachment, pdfBytes, postSubmission, taskDraft } from './fixtures.mjs'

const schema = 'guu_test_' + randomUUID().replaceAll('-', '')
let admin
let pool
let repository
let app
let createdSchema = false
let applied

before(async () => {
  const connectionString = process.env.TEST_DATABASE_URL
  assert.ok(connectionString, 'Set TEST_DATABASE_URL to a dedicated local test database.')
  const hostname = new URL(connectionString).hostname
  assert.ok(
    ['127.0.0.1', 'localhost', '[::1]'].includes(hostname),
    'Use a local PostgreSQL test DB.',
  )
  admin = new Pool({ connectionString, connectionTimeoutMillis: 2500 })
  await admin.query(`CREATE SCHEMA "${schema}"`)
  createdSchema = true
  pool = new Pool({
    connectionString,
    options: '-c search_path=' + schema,
    connectionTimeoutMillis: 2500,
  })
  applied = await migrate(pool)
  repository = createSubmissionRepository(pool)
  app = await createApp(readAppConfig({}), repository)
})

after(async () => {
  await app?.close()
  await pool?.end()
  try {
    if (createdSchema) {
      // The schema belongs to this test run and contains only generated fixtures.
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`)
    }
  } finally {
    await admin?.end()
  }
})

test('versioned migrations can be reapplied and readiness checks the schema', async () => {
  assert.equal(applied[0], '001_create_submissions.sql')
  assert.deepEqual(await migrate(pool), [])
  assert.equal((await app.inject('/api/v1/health')).statusCode, 200)
})

test('both endpoints persist their exact records, consent and attachments in PostgreSQL', async () => {
  const feedback = await postSubmission(app, '/api/v1/feedback', feedbackDraft, [pdfAttachment()])
  assert.equal(feedback.statusCode, 201)
  const feedbackId = feedback.json().id
  const task = await postSubmission(app, '/api/v1/task-applications', taskDraft, [pdfAttachment()])
  assert.equal(task.statusCode, 201)
  const taskId = task.json().id
  assert.notEqual(taskId, feedbackId)

  const feedbackRows = await pool.query(
    `SELECT s.kind, s.organization, s.name, s.email, s.phone, s.created_at,
            f.message, c.accepted, c.notice_version, c.accepted_at
       FROM submissions s JOIN feedback f ON f.submission_id = s.id
       JOIN consents c ON c.submission_id = s.id WHERE s.id = $1`,
    [feedbackId],
  )
  const [storedFeedback] = feedbackRows.rows
  assert.equal(storedFeedback.kind, 'feedback')
  assert.deepEqual(
    {
      organization: storedFeedback.organization,
      name: storedFeedback.name,
      email: storedFeedback.email,
      phone: storedFeedback.phone,
      message: storedFeedback.message,
      consent: storedFeedback.accepted,
    },
    feedbackDraft,
  )
  assert.equal(storedFeedback.notice_version, 'prototype-v1')
  assert.ok(storedFeedback.created_at instanceof Date)
  assert.ok(storedFeedback.accepted_at instanceof Date)

  const taskRows = await pool.query(
    `SELECT s.kind, t.source, t.project_name, t.beneficiary_count, t.patronymic,
            t.start_date::text, t.end_date::text, c.accepted
       FROM submissions s JOIN task_applications t ON t.submission_id = s.id
       JOIN consents c ON c.submission_id = s.id WHERE s.id = $1`,
    [taskId],
  )
  assert.deepEqual(taskRows.rows[0], {
    kind: 'task_application',
    source: taskDraft.source,
    project_name: taskDraft.projectName,
    beneficiary_count: '0',
    patronymic: null,
    start_date: taskDraft.startDate,
    end_date: taskDraft.endDate,
    accepted: true,
  })

  const attachments = await pool.query(
    `SELECT original_name, storage_name, media_type, size_bytes, content
       FROM attachments WHERE submission_id IN ($1, $2)`,
    [feedbackId, taskId],
  )
  assert.equal(attachments.rowCount, 2)
  assert.notEqual(attachments.rows[0].storage_name, attachments.rows[1].storage_name)
  for (const attachment of attachments.rows) {
    assert.equal(attachment.original_name, 'example.pdf')
    assert.equal(attachment.media_type, 'application/pdf')
    assert.equal(attachment.size_bytes, pdfBytes.length)
    assert.deepEqual(attachment.content, pdfBytes)
  }
})

test('a late attachment conflict rolls back every row in the submission transaction', async () => {
  async function counts() {
    const result = await pool.query(
      `SELECT (SELECT COUNT(*) FROM submissions) AS submissions,
              (SELECT COUNT(*) FROM feedback) AS feedback,
              (SELECT COUNT(*) FROM consents) AS consents,
              (SELECT COUNT(*) FROM attachments) AS attachments`,
    )
    return result.rows[0]
  }
  const before = await counts()
  const attachment = {
    originalName: 'atomic.pdf',
    storageName: randomUUID() + '.pdf',
    mediaType: 'application/pdf',
    bytes: pdfBytes,
  }
  await assert.rejects(repository.saveFeedback(feedbackDraft, [attachment, attachment]), {
    code: '23505',
  })
  assert.deepEqual(await counts(), before)
})

test('a real PostgreSQL authentication failure returns 503', async (t) => {
  const invalidCredentials = new URL(process.env.TEST_DATABASE_URL)
  invalidCredentials.username = 'missing_' + randomUUID().replaceAll('-', '')
  const brokenPool = new Pool({
    connectionString: invalidCredentials.toString(),
    connectionTimeoutMillis: 1500,
  })
  const brokenApp = await createApp(readAppConfig({}), createSubmissionRepository(brokenPool))
  t.after(async () => {
    await brokenApp.close()
    await brokenPool.end()
  })
  assert.equal((await brokenApp.inject('/api/v1/health')).statusCode, 503)
  const result = await postSubmission(brokenApp, '/api/v1/feedback', feedbackDraft)
  assert.equal(result.statusCode, 503)
  assert.equal(result.json().code, 'DATABASE_UNAVAILABLE')
})
