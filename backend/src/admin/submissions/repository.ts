import type { Pool } from 'pg'
import { inTransaction } from '../../db/transaction.js'
import type { FeedbackPayload, TaskApplicationPayload } from '../../validation/schemas.js'
import type { ListQuery, SubmissionKind, SubmissionStatus } from './inputs.js'

interface SubmissionSummary {
  id: string
  kind: SubmissionKind
  status: SubmissionStatus
  organization: string
  name: string
  email: string
  createdAt: string
}

interface SubmissionDetail {
  id: string
  kind: SubmissionKind
  status: SubmissionStatus
  createdAt: Date
  fields: Omit<FeedbackPayload, 'consent'> | Omit<TaskApplicationPayload, 'consent'>
  attachments: { id: string; originalName: string; mediaType: string; sizeBytes: number }[]
  consent: { accepted: boolean; acceptedAt: string; noticeVersion: string }
}

interface HistoryItem {
  id: string
  previousStatus: SubmissionStatus
  status: SubmissionStatus
  changedAt: string
  actor: { id: string; username: string }
}

interface AttachmentDownload {
  originalName: string
  mediaType: string
  content: Buffer
}

export function createAdminSubmissionRepository(pool: Pool) {
  return {
    async stats() {
      const { rows } = await pool.query<{
        taskApplications: string
        feedback: string
        new: string
        inProgress: string
        processed: string
      }>(`
        SELECT count(*) FILTER (WHERE kind = 'task_application') AS "taskApplications",
               count(*) FILTER (WHERE kind = 'feedback') AS feedback,
               count(*) FILTER (WHERE status = 'new') AS new,
               count(*) FILTER (WHERE status = 'in_progress') AS "inProgress",
               count(*) FILTER (WHERE status = 'processed') AS processed
          FROM submissions
      `)
      const row = rows[0]
      return {
        taskApplications: Number(row.taskApplications),
        feedback: Number(row.feedback),
        new: Number(row.new),
        inProgress: Number(row.inProgress),
        processed: Number(row.processed),
      }
    },

    async list({ kind, status, q, page, pageSize, sort }: ListQuery) {
      const direction = sort === 'oldest' ? 'ASC' : 'DESC'
      const { rows } = await pool.query<{ items: SubmissionSummary[]; total: string }>(
        `WITH filtered AS (
           SELECT s.id, s.kind, s.status, s.organization, s.name, s.email, s.created_at AS "createdAt"
             FROM submissions s
             LEFT JOIN task_applications t ON t.submission_id = s.id
            WHERE ($1::text IS NULL OR s.kind = $1)
              AND ($2::text IS NULL OR s.status = $2)
              AND ($3::text = '' OR strpos(
                lower(concat_ws(' ', s.id::text, s.organization, t.project_name,
                  t.surname, s.name, t.patronymic, s.email, s.phone) COLLATE pg_catalog.pg_c_utf8),
                lower($3 COLLATE pg_catalog.pg_c_utf8)
              ) > 0)
         ),
         page_items AS (
           SELECT * FROM filtered ORDER BY "createdAt" ${direction}, id ${direction}
            LIMIT $4::integer OFFSET $5::bigint
         )
         SELECT (SELECT count(*) FROM filtered) AS total,
                COALESCE(
                  jsonb_agg(page_items ORDER BY "createdAt" ${direction}, id ${direction}),
                  '[]'::jsonb
                ) AS items
           FROM page_items`,
        [kind, status, q, pageSize, (page - 1) * pageSize],
      )
      const { items, total } = rows[0]
      return { items, total: Number(total), page, pageSize }
    },

    async detail(id: string) {
      const { rows } = await pool.query<SubmissionDetail>(
        `SELECT s.id, s.kind, s.status, s.created_at AS "createdAt",
                jsonb_build_object(
                  'organization', s.organization, 'name', s.name, 'phone', s.phone, 'email', s.email
                ) || CASE WHEN s.kind = 'feedback' THEN jsonb_build_object('message', f.message)
                  ELSE jsonb_build_object(
                    'source', t.source, 'department', t.department, 'projectName', t.project_name,
                    'projectDescription', t.project_description, 'projectUrl', coalesce(t.project_url, ''),
                    'audience', t.audience, 'beneficiaryCount', t.beneficiary_count,
                    'mechanism', t.mechanism, 'deliverable', t.deliverable, 'skills', t.skills,
                    'disciplines', t.disciplines, 'startDate', t.start_date, 'endDate', t.end_date,
                    'surname', t.surname, 'patronymic', t.patronymic, 'noPatronymic', t.no_patronymic,
                    'extraInfo', t.extra_info
                  )
                END AS fields,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', a.id, 'originalName', a.original_name,
                    'mediaType', a.media_type, 'sizeBytes', a.size_bytes
                  ) ORDER BY a.created_at, a.id) FROM attachments a WHERE a.submission_id = s.id
                ), '[]'::jsonb) AS attachments,
                jsonb_build_object(
                  'accepted', c.accepted, 'acceptedAt', c.accepted_at, 'noticeVersion', c.notice_version
                ) AS consent
           FROM submissions s
           LEFT JOIN feedback f ON f.submission_id = s.id
           LEFT JOIN task_applications t ON t.submission_id = s.id
           JOIN consents c ON c.submission_id = s.id
          WHERE s.id = $1`,
        [id],
      )
      return rows[0]
    },

    async history(id: string) {
      const { rows } = await pool.query<{ items: HistoryItem[] }>(
        `SELECT coalesce((
           SELECT jsonb_agg(jsonb_build_object(
             'id', h.id::text, 'previousStatus', h.previous_status, 'status', h.status,
             'changedAt', h.changed_at, 'actor', jsonb_build_object('id', u.id, 'username', u.username)
           ) ORDER BY h.changed_at DESC, h.id DESC)
             FROM submission_status_history h JOIN admin_users u ON u.id = h.actor_id
            WHERE h.submission_id = s.id
         ), '[]'::jsonb) AS items
           FROM submissions s WHERE s.id = $1`,
        [id],
      )
      return rows[0]
    },

    changeStatus(id: string, nextStatus: SubmissionStatus, actorId: string) {
      return inTransaction(pool, async (client) => {
        const { rows } = await client.query<{ status: SubmissionStatus }>(
          'SELECT status FROM submissions WHERE id = $1 FOR UPDATE',
          [id],
        )
        const current = rows[0]
        if (!current || current.status === nextStatus) return current

        await client.query('UPDATE submissions SET status = $2 WHERE id = $1', [id, nextStatus])
        await client.query(
          `INSERT INTO submission_status_history (submission_id, actor_id, previous_status, status)
           VALUES ($1, $2, $3, $4)`,
          [id, actorId, current.status, nextStatus],
        )
        return { status: nextStatus }
      })
    },

    async attachment(id: string, attachmentId: string) {
      const { rows } = await pool.query<AttachmentDownload>(
        `SELECT original_name AS "originalName", media_type AS "mediaType", content
           FROM attachments WHERE submission_id = $1 AND id = $2`,
        [id, attachmentId],
      )
      return rows[0]
    },
  }
}

export type AdminSubmissionRepository = ReturnType<typeof createAdminSubmissionRepository>
