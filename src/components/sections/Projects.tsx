import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type TouchEvent,
} from 'react'
import { projects, type Project } from '../../data/projects'
import styles from './Projects.module.css'

const rotationDelay = 8000
const assets = import.meta.env.BASE_URL
const progressStyle = { '--project-rotation-delay': `${rotationDelay}ms` } as CSSProperties

function wrapIndex(index: number) {
  return (index + projects.length) % projects.length
}

function formatPosition(index: number) {
  return String(index).padStart(2, '0')
}

function ProjectDescription({ project }: { project: Project }) {
  const details = [
    { label: 'Команда проекта', value: project.team },
    { label: 'Курирующий преподаватель', value: project.professor },
    { label: 'Курирующий администратор', value: project.administrator },
  ].filter(({ value }) => Boolean(value))

  return (
    <>
      <div className={styles.description}>
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        {details.length > 0 && (
          <dl className={styles.details}>
            {details.map(({ label, value }, index) => (
              <div className={styles.detail} key={label}>
                <dt>
                  <span aria-hidden="true">{formatPosition(index + 1)}</span>
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <dl className={styles.partners}>
        <div>
          <dt>Социальный заказчик</dt>
          <dd>{project.customer}</dd>
        </div>
        {project.partner && (
          <div>
            <dt>Вуз-партнер</dt>
            <dd>{project.partner}</dd>
          </div>
        )}
      </dl>
    </>
  )
}

export function Projects() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [visible, setVisible] = useState(false)
  const [pageVisible, setPageVisible] = useState(() => !document.hidden)
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [autoplay, setAutoplay] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focusPaused, setFocusPaused] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const slides = useRef<HTMLDivElement>(null)
  const indicators = useRef<(HTMLButtonElement | null)[]>([])
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const hasMultipleProjects = projects.length > 1
  const canRotate = hasMultipleProjects && !reducedMotion
  const running = canRotate && autoplay && visible && pageVisible && !hovered && !focusPaused
  useEffect(() => {
    const observedSlides = slides.current
    if (!observedSlides || !('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.3),
      { threshold: 0.3 },
    )
    observer.observe(observedSlides)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReducedMotion(motionPreference.matches)
    const updateVisibility = () => setPageVisible(!document.hidden)

    motionPreference.addEventListener('change', updateMotion)
    document.addEventListener('visibilitychange', updateVisibility)

    return () => {
      motionPreference.removeEventListener('change', updateMotion)
      document.removeEventListener('visibilitychange', updateVisibility)
    }
  }, [])

  useEffect(() => {
    if (!running) return

    const timeout = window.setTimeout(() => {
      setActiveIndex((index) => wrapIndex(index + 1))
    }, rotationDelay)

    return () => window.clearTimeout(timeout)
  }, [activeIndex, running])

  function showProject(index: number) {
    if (index === activeIndex) return

    setActiveIndex(index)
    setAnnouncement(`Проект ${index + 1} из ${projects.length}. ${projects[index].title}`)
  }

  function moveProject(direction: -1 | 1) {
    showProject(wrapIndex(activeIndex + direction))
  }

  function handleIndicatorKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const keys: Record<string, number> = {
      ArrowLeft: wrapIndex(activeIndex - 1),
      ArrowRight: wrapIndex(activeIndex + 1),
      Home: 0,
      End: projects.length - 1,
    }
    if (!Object.hasOwn(keys, event.key)) return

    event.preventDefault()
    const index = keys[event.key]
    showProject(index)
    indicators.current[index]?.focus()
  }

  function beginTouch(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0]
    touchStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
  }

  function endTouch(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current
    touchStart.current = null
    const touch = event.changedTouches[0]
    if (!start || !touch) return

    const horizontalDistance = touch.clientX - start.x
    const verticalDistance = touch.clientY - start.y
    if (
      Math.abs(horizontalDistance) >= 50 &&
      Math.abs(horizontalDistance) > 1.5 * Math.abs(verticalDistance)
    ) {
      moveProject(horizontalDistance < 0 ? 1 : -1)
    }
  }

  function toggleRotation() {
    setAutoplay(!autoplay)
    setFocusPaused(false)
  }

  if (!projects.length) return null

  return (
    <section
      className={styles.section}
      id="projects"
      aria-labelledby="projects-title"
      aria-roledescription="карусель"
      style={progressStyle}
    >
      <div className={styles.intro}>
        <h2 id="projects-title">Лучшие реализованные проекты</h2>
        <p>
          В рамках программы студенты Государственного университета управления реализуют проекты,
          которые оказывают реальное влияние на общество. Эти проекты охватывают широкий спектр
          областей, от образования и экологии до социальной поддержки и правозащиты.
        </p>
      </div>
      <div
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        onFocusCapture={() => setFocusPaused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusPaused(false)
        }}
      >
        <div id="current-project" className={styles.slides} ref={slides}>
          {projects.map((project, index) => {
            const active = index === activeIndex

            return (
              <article
                key={project.id}
                className={styles.slide}
                aria-roledescription="слайд"
                aria-label={`${index + 1} из ${projects.length}`}
                aria-hidden={!active || undefined}
                inert={!active}
              >
                <div
                  className={styles.picture}
                  onTouchStart={active && hasMultipleProjects ? beginTouch : undefined}
                  onTouchEnd={active && hasMultipleProjects ? endTouch : undefined}
                  onTouchCancel={() => {
                    touchStart.current = null
                  }}
                >
                  {active && (
                    <img
                      src={`${assets}${project.image.replace(/^\//, '')}`}
                      alt={`Фото проекта «${project.title}»`}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                </div>
                <ProjectDescription project={project} />
              </article>
            )
          })}
        </div>
        {hasMultipleProjects && (
          <div className={styles.controls}>
            <span className={styles.position} aria-hidden="true">
              {formatPosition(activeIndex + 1)}/{formatPosition(projects.length)}
            </span>
            <div className={styles.indicators} aria-label="Выбрать проект" role="group">
              {projects.map(({ id, title }, index) => (
                <button
                  type="button"
                  className={styles.indicator}
                  key={id}
                  ref={(button) => {
                    indicators.current[index] = button
                  }}
                  tabIndex={activeIndex === index ? 0 : -1}
                  aria-label={`${index + 1}. ${title}`}
                  aria-current={activeIndex === index ? 'true' : undefined}
                  aria-controls="current-project"
                  data-running={activeIndex === index && running}
                  onKeyDown={handleIndicatorKeyDown}
                  onClick={() => showProject(index)}
                >
                  <span aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className={styles.switches}>
              {canRotate && (
                <button
                  className={styles.control}
                  type="button"
                  aria-label={
                    autoplay
                      ? 'Остановить автоматическую смену проектов'
                      : 'Запустить автоматическую смену проектов'
                  }
                  aria-controls="current-project"
                  onClick={toggleRotation}
                >
                  <span className={autoplay ? styles.pause : styles.play} aria-hidden="true" />
                </button>
              )}
              <button
                className={styles.control}
                type="button"
                aria-label="Предыдущий проект"
                aria-controls="current-project"
                onClick={() => moveProject(-1)}
              >
                <span className={`${styles.arrow} ${styles.previous}`} aria-hidden="true" />
              </button>
              <button
                className={styles.control}
                type="button"
                aria-label="Следующий проект"
                aria-controls="current-project"
                onClick={() => moveProject(1)}
              >
                <span className={styles.arrow} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        <p className={styles.visuallyHidden} aria-live="polite">
          {announcement}
        </p>
      </div>
    </section>
  )
}
