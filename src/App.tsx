import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Admin } from './admin/Admin'
import { ContactForm } from './components/forms/ContactForm'
import { Contacts } from './components/layout/Contacts'
import { Header } from './components/layout/Header'
import { Hero } from './components/layout/Hero'
import { Achievements } from './components/sections/Achievements'
import { Faq } from './components/sections/Faq'
import { Partners } from './components/sections/Partners'
import { About, Team } from './components/sections/ProgramOverview'
import { Benefits, ProgramStages } from './components/sections/ProgramStages'
import { Projects } from './components/sections/Projects'
import { Resources } from './components/sections/Resources'
import { footerDocuments } from './data/documents'
import { TaskPage } from './pages/TaskPage'

const siteTitle = '«Обучение служением» в Государственном университете управления'

function RouteEffects() {
  const { pathname, hash, key } = useLocation()
  const navigationType = useNavigationType()
  const mounted = useRef(false)

  useLayoutEffect(() => {
    const initialMount = !mounted.current
    mounted.current = true

    // Let the browser restore previous scroll positions for Back and Forward.
    if (!initialMount && navigationType === 'POP') return

    if (hash) {
      const section = document.getElementById(hash.slice(1))
      if (section) {
        section.scrollIntoView({ block: 'start', behavior: initialMount ? 'instant' : 'auto' })
        if (!initialMount) focusHeading(section)
        return
      }
    }

    if (!initialMount) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      const main = document.getElementById('main-content')
      if (main) focusHeading(main)
    }
  }, [pathname, hash, key, navigationType])

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': siteTitle,
      '/predlozhit-zadachu': `Предложить задачу — ${siteTitle}`,
    }
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      document.title = `Панель администратора — ${siteTitle}`
    } else {
      document.title = titles[pathname] ?? `Страница не найдена — ${siteTitle}`
    }
  }, [pathname])

  return null
}

function focusHeading(section: HTMLElement) {
  const target = section.querySelector<HTMLElement>('h1, h2:not([data-visually-hidden])') ?? section
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
}

function Home() {
  return (
    <>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <About />
        <Team />
        <Achievements />
        <Projects />
        <Partners />
        <Benefits />
        <ProgramStages />
        <Resources />
        <Faq />
        <ContactForm />
      </main>
      <Contacts documents={footerDocuments} />
    </>
  )
}

function Task() {
  return (
    <>
      <Header standalone />
      <main id="main-content" tabIndex={-1}>
        <TaskPage />
        <ContactForm />
      </main>
      <Contacts documents={footerDocuments} />
    </>
  )
}

function NotFound() {
  return (
    <>
      <Header standalone />
      <main className="not-found" id="main-content" tabIndex={-1}>
        <h1>Страница не найдена</h1>
        <Link className="action-link" to="/">
          Перейти на главную
        </Link>
      </main>
    </>
  )
}

export function App() {
  return (
    <div className="site">
      <a className="skip-link" href="#main-content">
        Перейти к содержанию
      </a>
      <RouteEffects />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/predlozhit-zadachu" element={<Task />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  )
}
