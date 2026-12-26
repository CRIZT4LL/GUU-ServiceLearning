import type { Buffer } from 'node:buffer'
import type { Pool, PoolClient } from 'pg'
import { inTransaction } from '../db/transaction.js'
import type { FeedbackPayload, TaskApplicationPayload } from '../validation/schemas.js'

export interface SubmissionAttachment {
  originalName: string
  storageName: string
  mediaType: string
  bytes: Buffer
}

const noticeVersion = 'prototype-v1'

export function createSubmissionRepository(pool: Pool) {
  function persistSubmission(
    kind: 'feedback' | 'task_application',
    draft: FeedbackPayload | TaskApplicationPayload,
    attachments: readonly SubmissionAttachment[],
    insertDetails: (client: PoolClient, id: string) => Promise<unknown>,
  ) {
    return inTransaction(pool, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO submissions (kind, organization, name, phone, email)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [kind, draft.organization, draft.name, draft.phone, draft.email],
      )
      const { id } = rows[0]
      await insertDetails(client, id)
      await client.query(
        'INSERT INTO consents (submission_id, accepted, notice_version) VALUES ($1, $2, $3)',
        [id, draft.consent, noticeVersion],
      )

      for (const { originalName, storageName, mediaType, bytes } of attachments) {
        await client.query(
          `INSERT INTO attachments (submission_id, original_name, storage_name, media_type, content)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, originalName, storageName, mediaType, bytes],
        )
      }

      return id
    })
  }

  return {
    async checkHealth() {
      await pool.query('SELECT id FROM submissions LIMIT 0')
    },

    saveFeedback(draft: FeedbackPayload, attachments: readonly SubmissionAttachment[]) {
      return persistSubmission('feedback', draft, attachments, (client, id) =>
        client.query('INSERT INTO feedback (submission_id, message) VALUES ($1, $2)', [
          id,
          draft.message,
        ]),
      )
    },

    saveTaskApplication(
      draft: TaskApplicationPayload,
      attachments: readonly SubmissionAttachment[],
    ) {
      return persistSubmission('task_application', draft, attachments, (client, id) =>
        client.query(
          `INSERT INTO task_applications (
             submission_id, source, department, project_name, project_description, project_url,
             audience, beneficiary_count, mechanism, deliverable, skills, disciplines, start_date,
             end_date, surname, patronymic, no_patronymic, extra_info
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
           )`,
          [
            id,
            draft.source,
            draft.department,
            draft.projectName,
            draft.projectDescription,
            draft.projectUrl || null,
            draft.audience,
            draft.beneficiaryCount,
            draft.mechanism,
            draft.deliverable,
            draft.skills,
            draft.disciplines,
            draft.startDate,
            draft.endDate,
            draft.surname,
            draft.patronymic,
            draft.noPatronymic,
            draft.extraInfo,
          ],
        ),
      )
    },
  }
}

export type SubmissionRepository = ReturnType<typeof createSubmissionRepository>
