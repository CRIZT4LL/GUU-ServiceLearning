import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router'
import { RecordDetail } from './RecordDetail'
import { Records } from './Records'
import { formatNumber, sections } from './model'
import type { Kind, Statistics } from './model'
import { errorMessage, useAdminResource } from './resource'
import { useAdminSession } from './session'
import { SessionProvider } from './SessionProvider'
import { Loading, Problem } from './Ui'
import styles from './Admin.module.css'

function SessionNotice() {
  const { state, refresh } = useAdminSession()
  return (
    <main className={styles.authPage} id="main-content" tabIndex={-1}>
      <section className={styles.authCard}>
        <h1>Панель администратора</h1>
        {state.status === 'unavailable' ? (
          <Problem message={state.message} retry={refresh} />
        ) : (
          <Loading>Проверка сессии…</Loading>
        )}
      </section>
    </main>
  )
}

function returnPath(value: unknown) {
  return typeof value === 'string' &&
    (value === '/admin' || (value.startsWith('/admin/') && value !== '/admin/login')) &&
    !value.includes('\\')
    ? value
    : '/admin'
}

function Login() {
  const { state, signIn } = useAdminSession()
  const location = useLocation()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState('')

  if (state.status === 'authenticated') {
    return <Navigate to={returnPath(location.state?.returnPath)} replace />
  }
  if (state.status !== 'anonymous') return <SessionNotice />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const values = new FormData(form)
    const username = String(values.get('username') ?? '').trim()
    const password = String(values.get('password') ?? '')
    setPending(true)
    setProblem('')
    try {
      await signIn(username, password)
    } catch (error) {
      setProblem(errorMessage(error))
      const input = form.elements.namedItem('password')
      if (input instanceof HTMLInputElement) input.value = ''
    } finally {
      setPending(false)
    }
  }

  return (
    <main className={styles.authPage} id="main-content" tabIndex={-1}>
      <section className={styles.authCard} aria-labelledby="admin-login-title">
        <p className={styles.brand}>Обучение служением · ГУУ</p>
        <h1 id="admin-login-title">Вход для сотрудников</h1>
        <form className={styles.loginForm} method="post" onSubmit={submit}>
          <label>
            Логин
            <input name="username" type="text" autoComplete="username" maxLength={64} required />
          </label>
          <label>
            Пароль
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={256}
              required
            />
          </label>
          {problem && <Problem message={problem} />}
          <button type="submit" className={styles.primary} disabled={pending}>
            {pending ? 'Вход…' : 'Войти'}
          </button>
        </form>
        <Link to="/" className={styles.textLink}>
          Вернуться на сайт
        </Link>
      </section>
    </main>
  )
}

function Guard() {
  const { state } = useAdminSession()
  const location = useLocation()
  if (state.status === 'anonymous') {
    return <Navigate to="/admin/login" state={{ returnPath: location.pathname }} replace />
  }
  return state.status === 'authenticated' ? <Outlet /> : <SessionNotice />
}

function Shell() {
  const { state, signOut } = useAdminSession()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState('')
  if (state.status !== 'authenticated') return null

  async function leave() {
    if (pending) return
    setPending(true)
    setProblem('')
    try {
      await signOut()
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link className={styles.sidebarBrand} to="/admin">
          Обучение служением · ГУУ
        </Link>
        <nav className={styles.nav} aria-label="Разделы административной панели">
          <NavLink end to="/admin">
            Обзор
          </NavLink>
          <NavLink to={sections.task_application.path}>Заявки</NavLink>
          <NavLink to={sections.feedback.path}>Обращения</NavLink>
        </nav>
      </aside>
      <main className={styles.workspace} id="main-content" tabIndex={-1}>
        <div className={styles.toolbar}>
          <span className={styles.account}>{state.session.user.username}</span>
          <button className={styles.secondary} type="button" onClick={leave} disabled={pending}>
            {pending ? 'Выход…' : 'Выйти'}
          </button>
        </div>
        {problem && <Problem message={problem} />}
        <Outlet />
      </main>
    </div>
  )
}

const indicators = [
  { field: 'taskApplications', label: 'Заявки', path: sections.task_application.path },
  { field: 'feedback', label: 'Обращения', path: sections.feedback.path },
  { field: 'new', label: 'Новые' },
  { field: 'inProgress', label: 'В работе' },
  { field: 'processed', label: 'Обработанные' },
] as const

function Overview() {
  const { resource, reload } = useAdminResource<Statistics>('/stats')
  return (
    <section className={styles.stack} aria-labelledby="admin-stats-title">
      <h1 id="admin-stats-title">Обзор</h1>
      {resource.status === 'loading' && <Loading>Загружаем статистику…</Loading>}
      {resource.status === 'error' && <Problem message={resource.message} retry={reload} />}
      {resource.status === 'ready' && (
        <dl className={styles.statistics}>
          {indicators.map((item) => (
            <div key={item.field} className={styles.stat}>
              <dt>{'path' in item ? <Link to={item.path}>{item.label}</Link> : item.label}</dt>
              <dd>{formatNumber(resource.data[item.field])}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

function DetailRoute({ kind }: { kind: Kind }) {
  const { id } = useParams()
  if (!id) return <Navigate to={sections[kind].path} replace />
  return <RecordDetail key={id} id={id} kind={kind} />
}

export function Admin() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<Guard />}>
          <Route element={<Shell />}>
            <Route index element={<Overview />} />
            <Route
              path="task-applications"
              element={<Records key="task_application" kind="task_application" />}
            />
            <Route path="task-applications/:id" element={<DetailRoute kind="task_application" />} />
            <Route path="feedback" element={<Records key="feedback" kind="feedback" />} />
            <Route path="feedback/:id" element={<DetailRoute kind="feedback" />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </SessionProvider>
  )
}
