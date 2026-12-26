import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { jsonBody } from './api'
import { describeFields, formatBytes, formatDateTime, sections, statusLabels } from './model'
import type { Attachment, History, Kind, Status, Submission } from './model'
import { errorMessage, useAdminResource } from './resource'
import { useAdminSession } from './session'
import { Loading, Problem, StatusLabel } from './Ui'
import styles from './Admin.module.css'

function routeFor(id: string) {
  return '/submissions/' + encodeURIComponent(id)
}

export function RecordDetail({ id, kind }: { id: string; kind: Kind }) {
  const { resource, reload } = useAdminResource<Submission>(routeFor(id))
  if (resource.status === 'ready' && resource.data.kind !== kind) {
    return (
      <Navigate replace to={sections[resource.data.kind].path + '/' + encodeURIComponent(id)} />
    )
  }
  return (
    <section className={styles.stack} aria-labelledby="admin-detail-title">
      <Link to={sections[kind].path} className={styles.textLink}>
        К списку записей
      </Link>
      <h1 id="admin-detail-title">
        {kind === 'task_application' ? 'Заявка на социальную задачу' : 'Обращение'}
      </h1>
      {resource.status === 'loading' && <Loading>Загружаем запись…</Loading>}
      {resource.status === 'error' && <Problem message={resource.message} retry={reload} />}
      {resource.status === 'ready' && <Record data={resource.data} />}
    </section>
  )
}

function Record({ data }: { data: Submission }) {
  const [historyRevision, setHistoryRevision] = useState(0)
  const [status, setStatus] = useState(data.status)
  const [notice, setNotice] = useState('')

  function updateStatus(next: Status) {
    setStatus(next)
    setNotice('Статус сохранён.')
    setHistoryRevision((value) => value + 1)
  }

  return (
    <>
      <section className={styles.card} aria-label="Текущий статус">
        <div className={styles.recordMeta}>
          <p>
            Поступила <time dateTime={data.createdAt}>{formatDateTime(data.createdAt)}</time>
          </p>
          <StatusLabel status={status} />
        </div>
        <StatusForm id={data.id} current={status} onSaved={updateStatus} />
        {notice && <Loading>{notice}</Loading>}
      </section>

      <section className={styles.card} aria-labelledby="admin-detail-fields">
        <h2 id="admin-detail-fields">Данные формы</h2>
        <dl className={styles.fieldsGrid}>
          {describeFields(data).map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>Согласие на обработку данных</dt>
            <dd>{data.consent?.accepted ? 'Получено' : 'Нет сведений о согласии'}</dd>
          </div>
          {data.consent && (
            <>
              <div>
                <dt>Дата согласия</dt>
                <dd>
                  <time dateTime={data.consent.acceptedAt}>
                    {formatDateTime(data.consent.acceptedAt)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Версия согласия</dt>
                <dd>{data.consent.noticeVersion}</dd>
              </div>
            </>
          )}
        </dl>
      </section>

      <Attachments id={data.id} items={data.attachments} />
      <StatusHistory key={historyRevision} id={data.id} />
    </>
  )
}

function StatusForm({
  id,
  current,
  onSaved,
}: {
  id: string
  current: Status
  onSaved: (next: Status) => void
}) {
  const { request } = useAdminSession()
  const [selected, setSelected] = useState<Status>(current)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || selected === current) return
    setPending(true)
    setProblem('')
    try {
      await request(routeFor(id) + '/status', jsonBody({ status: selected }, { method: 'PATCH' }))
      onSaved(selected)
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={styles.stack}>
      <form className={styles.inlineForm} onSubmit={submit}>
        <label>
          Изменить статус
          <select
            value={selected}
            onChange={(event) => setSelected(event.target.value as Status)}
            disabled={pending}
          >
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={styles.primary} disabled={selected === current || pending}>
          {pending ? 'Сохранение…' : 'Сохранить статус'}
        </button>
      </form>
      {problem && <Problem message={problem} />}
    </div>
  )
}

function Attachments({ id, items }: { id: string; items: Attachment[] }) {
  const { request } = useAdminSession()
  const [pending, setPending] = useState<string>()
  const [problem, setProblem] = useState('')

  async function download(attachment: Attachment) {
    if (pending) return
    setPending(attachment.id)
    setProblem('')
    try {
      const response = await request(
        routeFor(id) + '/attachments/' + encodeURIComponent(attachment.id),
      )
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = attachment.originalName
      document.body.append(link)
      try {
        link.click()
      } finally {
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setPending(undefined)
    }
  }

  return (
    <section className={styles.card} aria-labelledby="admin-attachment-title">
      <h2 id="admin-attachment-title">Вложения</h2>
      {items.length === 0 ? (
        <p className={styles.muted}>Вложений нет.</p>
      ) : (
        <ul className={styles.entryList}>
          {items.map((file) => (
            <li className={styles.attachment} key={file.id}>
              <div>
                <p>{file.originalName}</p>
                <small className={styles.muted}>
                  {file.mediaType} · {formatBytes(file.sizeBytes)}
                </small>
              </div>
              <button
                type="button"
                className={styles.secondary}
                aria-label={'Скачать ' + file.originalName}
                disabled={Boolean(pending)}
                onClick={() => download(file)}
              >
                {pending === file.id ? 'Загрузка…' : 'Скачать'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {problem && <Problem message={problem} />}
    </section>
  )
}

function StatusHistory({ id }: { id: string }) {
  const { resource, reload } = useAdminResource<History>(routeFor(id) + '/history')
  return (
    <section className={styles.card} aria-labelledby="admin-history-title">
      <h2 id="admin-history-title">История статусов</h2>
      {resource.status === 'loading' && <Loading>Загружаем историю…</Loading>}
      {resource.status === 'error' && <Problem message={resource.message} retry={reload} />}
      {resource.status === 'ready' &&
        (resource.data.items.length === 0 ? (
          <p className={styles.muted}>Статус ещё не менялся.</p>
        ) : (
          <ol className={styles.entryList}>
            {resource.data.items.map((item) => (
              <li key={item.id} className={styles.historyRow}>
                <span>
                  {statusLabels[item.previousStatus]} → {statusLabels[item.status]}
                </span>
                <span className={styles.muted}>
                  {item.actor.username} ·{' '}
                  <time dateTime={item.changedAt}>{formatDateTime(item.changedAt)}</time>
                </span>
              </li>
            ))}
          </ol>
        ))}
    </section>
  )
}
