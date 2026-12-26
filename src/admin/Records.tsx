import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { formatDateTime, formatNumber, sections, statusLabels } from './model'
import type { Kind, Status, SubmissionPage } from './model'
import { useAdminResource } from './resource'
import { Loading, Problem, StatusLabel } from './Ui'
import styles from './Admin.module.css'

interface Filters {
  q: string
  status: Status | ''
  sort: 'newest' | 'oldest'
  page: number
}

export function Records({ kind }: { kind: Kind }) {
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Filters>({ q: '', status: '', sort: 'newest', page: 1 })
  const { path, title } = sections[kind]
  const params = new URLSearchParams({ kind, sort: filters.sort, page: String(filters.page) })
  if (filters.q) params.set('q', filters.q)
  if (filters.status) params.set('status', filters.status)
  const { resource, reload } = useAdminResource<SubmissionPage>('/submissions?' + params)

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters((current) => ({ ...current, q: search.trim(), page: 1 }))
  }

  return (
    <section className={styles.stack} aria-labelledby="admin-records-title">
      <h1 id="admin-records-title">{title}</h1>
      <form className={styles.filters} onSubmit={applySearch}>
        <label>
          Поиск
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={200}
          />
        </label>
        <button className={styles.primary} type="submit">
          Найти
        </button>
        <label>
          Статус
          <select
            value={filters.status}
            onChange={(event) => {
              const status = event.target.value as Filters['status']
              setFilters((current) => ({ ...current, status, page: 1 }))
            }}
          >
            <option value="">Все статусы</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Сортировка
          <select
            value={filters.sort}
            onChange={(event) => {
              const sort = event.target.value as Filters['sort']
              setFilters((current) => ({ ...current, sort, page: 1 }))
            }}
          >
            <option value="newest">Сначала новые</option>
            <option value="oldest">Сначала старые</option>
          </select>
        </label>
      </form>

      {resource.status === 'loading' && <Loading>Загружаем записи…</Loading>}
      {resource.status === 'error' && <Problem message={resource.message} retry={reload} />}
      {resource.status === 'ready' && (
        <RecordsPage
          data={resource.data}
          path={path}
          title={title}
          changePage={(page) => setFilters((current) => ({ ...current, page }))}
        />
      )}
    </section>
  )
}

function RecordsPage({
  data,
  path,
  title,
  changePage,
}: {
  data: SubmissionPage
  path: string
  title: string
  changePage: (page: number) => void
}) {
  const { items, total, page, pageSize } = data
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  return (
    <>
      {items.length > 0 ? (
        <div className={styles.tableWrap} role="region" aria-label={title} tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Организация</th>
                <th scope="col">Отправитель</th>
                <th scope="col">Поступила</th>
                <th scope="col">Статус</th>
                <th scope="col">Просмотр</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.organization}</td>
                  <td>{item.name}</td>
                  <td>
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  </td>
                  <td>
                    <StatusLabel status={item.status} />
                  </td>
                  <td>
                    <Link
                      className={styles.textLink}
                      to={path + '/' + encodeURIComponent(item.id)}
                      aria-label={'Открыть запись от «' + item.organization + '»'}
                    >
                      Открыть
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.notice}>Записи не найдены.</p>
      )}
      {total > 0 && (
        <nav className={styles.pagination} aria-label="Страницы списка">
          <span>Всего: {formatNumber(total)}</span>
          <span aria-live="polite">
            Страница {page} из {pageCount}
          </span>
          <button
            type="button"
            className={styles.secondary}
            disabled={page <= 1}
            onClick={() => changePage(page - 1)}
          >
            Назад
          </button>
          <button
            type="button"
            className={styles.secondary}
            disabled={page >= pageCount}
            onClick={() => changePage(page + 1)}
          >
            Далее
          </button>
        </nav>
      )}
    </>
  )
}
