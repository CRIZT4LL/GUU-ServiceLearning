import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { benefits, stages } from '../../data/program'
import styles from './ProgramStages.module.css'

export function Benefits() {
  return (
    <section className={styles.benefits} aria-labelledby="benefits-title">
      <div className={styles.benefitsIntro}>
        <h2 className={styles.title} id="benefits-title">
          Преимущества участия
        </h2>
        <p>
          Программа «Обучение служением» в Государственном университете управления предоставляет
          уникальные возможности для студентов, социальных партнёров и университетов. Участие в
          программе открывает перед студентами широкие перспективы для личного и профессионального
          роста, а также даёт шанс сделать реальный вклад в решение общественно значимых задач.
        </p>
      </div>
      <div className={styles.benefitGrid}>
        {benefits.map(({ title, points }) => (
          <article className={styles.benefit} key={title}>
            <h3>{title}</h3>
            <ol>
              {points.map((point, index) => (
                <li key={point}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  {point}
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
    </section>
  )
}

export function ProgramStages() {
  const stageList = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const list = stageList.current
    if (!list || !('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            target.setAttribute('data-visible', 'true')
            observer.unobserve(target)
          }
        }
      },
      { threshold: 0.18 },
    )

    for (const stage of list.children) observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  return (
    <section className={styles.roadMap} id="implementation" aria-labelledby="stages-title">
      <h2 className={styles.title} id="stages-title">
        Дорожная карта участника
      </h2>
      <p className={styles.intro}>
        Мы подготовили всю необходимую информацию: от инструкций по подаче заявок до сроков и
        форматов защиты проектов, для участников программы в Государственном университете
        управления.
      </p>
      <ol className={styles.stages} ref={stageList}>
        {stages.map(({ id, title, description }, index) => (
          <li key={id} className={styles.stage} data-visible={index === 0 || undefined}>
            <span className={styles.stageNumber} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3>{title}</h3>
            <div className={styles.stageDescription}>
              {description.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {index === 0 && (
                <Link className="action-link" to="/predlozhit-zadachu">
                  <span aria-hidden="true">↗</span> Предложить задачу
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
