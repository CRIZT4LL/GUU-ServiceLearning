import { Link } from 'react-router'
import { socialPartners } from '../../data/partners'
import styles from './Partners.module.css'

export function Partners() {
  return (
    <>
      <section className={styles.partnerSection} id="partners" aria-labelledby="partners-title">
        <h2 className={styles.heading} id="partners-title">
          Социальные партнеры
        </h2>
        <p>
          Программа активно сотрудничает с различными социальными партнёрами — от НКО до бизнеса и
          государственных структур, которые оказывают важную поддержку и помощь в реализации
          социально значимых проектов.
        </p>
        <ul className={styles.logos} tabIndex={0} aria-label="Логотипы социальных партнёров">
          {socialPartners.map(({ id, logo, name, width, height }) => (
            <li key={id}>
              <img
                src={`/icons/partners/${logo}`}
                alt={name}
                width={width}
                height={height}
                loading="lazy"
              />
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.join} aria-labelledby="partners-join">
        <h2 id="partners-join">
          Вы тоже можете стать нашим социальным партнёром и оставить свою задачу
        </h2>
        <div className={styles.cards}>
          <article>
            <div>
              <span className={styles.number} aria-hidden="true">
                01
              </span>
              <h3>Кто такой социальный партнёр?</h3>
            </div>
            <p>
              Социальным партнёром в рамках программы является заказчик, который формулирует и
              предоставляет социальную задачу. Он может быть как внутренним (ГУУ и его структурные
              подразделения), так и внешним.
            </p>
          </article>
          <article>
            <div>
              <span className={styles.number} aria-hidden="true">
                02
              </span>
              <h3>Кто может стать социальным партнёром?</h3>
            </div>
            <div>
              <p>Социальными партнёрами могут стать:</p>
              <ol>
                <li>некоммерческие организации любых юридических форм;</li>
                <li>органы государственной и муниципальной власти;</li>
                <li>
                  социальные предприниматели и бизнес, реализующий программы корпоративной
                  социальной ответственности и устойчивого развития.
                </li>
              </ol>
            </div>
          </article>
          <article className={styles.accent}>
            <div>
              <span className={styles.number} aria-hidden="true">
                03
              </span>
              <h3>Как стать социальным партнёром?</h3>
            </div>
            <div>
              <p>
                Оставьте заявку и администратор проектного офиса по реализации программы «Обучение
                служением» свяжется с вами в ближайшее время для уточнения всех деталей.
              </p>
              <Link to="/predlozhit-zadachu" className="action-link">
                <span aria-hidden="true">↗</span> Оставить заявку
              </Link>
            </div>
          </article>
        </div>
      </section>
    </>
  )
}
