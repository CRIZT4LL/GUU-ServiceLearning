import { documents } from '../../data/documents'
import styles from './Resources.module.css'

export function Resources() {
  return (
    <section aria-labelledby="resources-title" className={styles.resources}>
      <h2 className={styles.title} id="resources-title">
        Справочная информация
      </h2>
      <p className={styles.lead}>
        Вы можете ознакомиться с информацией, которая поможет вам разобраться с терминами программы,
        а также получить доступ к полезным материалам, необходимым для успешной работы с проектами в
        процессе обучения.
      </p>
      <ul className={styles.cards}>
        {documents.map(({ id, title, href }) => (
          <li key={id}>
            {href ? (
              <a className={`${styles.card} ${styles.link}`} href={href}>
                <span aria-hidden="true" className={styles.arrow} />
                <span className={styles.cardTitle}>{title}</span>
              </a>
            ) : (
              <div className={styles.card}>
                <span aria-hidden="true" className={styles.arrow} />
                <span className={styles.status}>Документ недоступен</span>
                <p className={styles.cardTitle}>{title}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
