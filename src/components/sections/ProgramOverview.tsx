import { statistics } from '../../data/statistics'
import { team } from '../../data/team'
import styles from './ProgramOverview.module.css'

export function About() {
  return (
    <section
      className={`${styles.section} ${styles.about}`}
      id="about"
      aria-labelledby="about-title"
    >
      <h2 id="about-title" className={styles.title}>
        О программе
      </h2>
      <div className={styles.lead}>
        <p>
          Образовательная программа «Обучение служением» представляет собой особый образовательный
          формат, в рамках которого школьники и студенты участвуют в разработке и реализации
          проектов, направленных на решение актуальных общественных задач. Работа ведётся в
          партнёрстве с некоммерческими организациями, государственными структурами и компаниями,
          придерживающимися принципов социальной ответственности, во время учебного процесса.
        </p>
        <p>
          Реализация этой инициативы содействует достижению целей, закреплённых в пункте 1б Указа
          Президента РФ от 7 мая 2024 года № 309 «О национальных целях развития Российской Федерации
          на период до 2030 года и на перспективу до 2036 года», в части обеспечения условий для
          самореализации личности, раскрытия её способностей, воспитания патриотизма и социальной
          ответственности.
        </p>
      </div>
      <ul className={styles.statistics} aria-label="Статистика программы">
        {statistics.map(({ value, label, icon, accent, decoration }) => (
          <li className={styles.stat} data-accent={accent} data-decoration={decoration} key={icon}>
            <img src={`/icons/statistics/${icon}.svg`} alt="" loading="lazy" />
            <div className={styles.statLabel}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Team() {
  return (
    <section className={styles.section} id="team" aria-labelledby="team-title">
      <h2 id="team-title" className={styles.title}>
        Команда
      </h2>
      <div className={styles.lead}>
        <p>
          Реализация программы в университете осуществляется сотрудниками Управления молодёжной
          политики и воспитательной работы Государственного университета управления.
        </p>
        <p>
          Все администраторы программы являются студентами, имеющими успешный опыт реализации
          подобных проектов и обученными управлению и координации программы в образовательных
          организациях.
        </p>
      </div>
      <div className={styles.team}>
        {team.map(({ surname, givenNames, role, image, crop, phone, email, telegram }) => (
          <article className={styles.member} key={image}>
            <div className={styles.portrait}>
              <img
                src={`/images/team/${image}.webp`}
                alt={`${surname} ${givenNames}`}
                loading="lazy"
                decoding="async"
                style={{
                  width: `${crop.width}%`,
                  left: `${crop.left}%`,
                  top: `${crop.top}%`,
                }}
              />
            </div>
            <h3>
              {surname}
              <br />
              {givenNames}
            </h3>
            <p className={styles.role}>{role}</p>
            <dl className={styles.memberContacts}>
              <div>
                <dt>Тел.:</dt>
                <dd>
                  <a href={`tel:+${phone.replace(/\D/g, '')}`}>{phone}</a>
                </dd>
              </div>
              <div>
                <dt>Эл. почта:</dt>
                <dd>
                  <a href={`mailto:${email}`}>{email}</a>
                </dd>
              </div>
              {telegram && (
                <div>
                  <dt>Телеграм:</dt>
                  <dd>
                    <a href={`https://t.me/${telegram}`}>@{telegram}</a>
                  </dd>
                </div>
              )}
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}
