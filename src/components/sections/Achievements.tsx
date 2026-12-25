import { achievements, achievementsIntro } from '../../data/achievements'
import styles from './Achievements.module.css'

export function Achievements() {
  return (
    <section id="achievements" aria-labelledby="achievement-title">
      <h2 className={styles.visuallyHidden} id="achievement-title" data-visually-hidden>
        Достижения
      </h2>
      <div className={styles.banner}>
        <img
          src="/images/achievements.webp"
          alt="Команда программы «Обучение служением» в ГУУ"
          loading="lazy"
          decoding="async"
        />
        <p className={styles.bannerText}>{achievementsIntro}</p>
      </div>
      <ul className={styles.cards}>
        {achievements.map(({ id, title, description, palette, ornament, icon }) => (
          <li className={styles.card} key={id} data-palette={palette}>
            {ornament && (
              <img
                className={styles.ornament}
                src={`/icons/achievements/${ornament.file}`}
                width={ornament.width}
                height={ornament.height}
                alt=""
                loading="lazy"
              />
            )}
            {title && <h3>{title}</h3>}
            {icon && (
              <img
                src={`/icons/achievements/${icon.file}`}
                width={icon.width}
                height={icon.height}
                alt=""
                loading="lazy"
              />
            )}
            <p>{description}</p>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        * Статистическая информация по данным реализации Программы в ГУУ в 2025 году.
      </p>
    </section>
  )
}
