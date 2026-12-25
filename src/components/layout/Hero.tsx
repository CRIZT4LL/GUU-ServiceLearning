import { Link } from 'react-router'
import styles from './Hero.module.css'

const assets = import.meta.env.BASE_URL

export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <img
        className={styles.photo}
        src={`${assets}images/hero.webp`}
        alt="Участницы программы выступают в Государственном университете управления"
        width={4096}
        height={2730}
        fetchPriority="high"
      />
      <div className={styles.content}>
        <h1 className={styles.title} id="hero-title">
          <span>«Обучение служением»</span> <span>в Государственном университете</span>{' '}
          <span>управления</span>
        </h1>
        <p className={styles.lead}>
          Освещаем важность служения обществу, предлагая студентам возможность получения уникального
          опыта при реализации реальных проектов.
        </p>
        <div className={styles.actions}>
          <Link className={`${styles.action} ${styles.primary}`} to="/predlozhit-zadachu">
            <img src={`${assets}icons/header/external-arrow.svg`} alt="" width="9" height="9" />
            Предложить задачу
          </Link>
          <Link className={`${styles.action} ${styles.secondary}`} to="/#about">
            Подробнее о программе
          </Link>
        </div>
      </div>
    </section>
  )
}
