import { useState } from 'react'
import { faqs } from '../../data/faq'
import styles from './Faq.module.css'

export function Faq() {
  const [expandedId, setExpandedId] = useState<string | null>(null)

  return (
    <section aria-labelledby="faq-title" className={styles.faq} id="faq">
      <h2 className={styles.title} id="faq-title">
        Частые вопросы
      </h2>
      <div className={styles.items}>
        {faqs.map(({ id, question, paragraphs, points }) => {
          const expanded = expandedId === id
          const buttonId = `faq-trigger-${id}`
          const panelId = `faq-answer-${id}`

          return (
            <div className={styles.item} data-open={expanded} key={id}>
              <h3>
                <button
                  aria-controls={panelId}
                  aria-expanded={expanded}
                  className={styles.question}
                  id={buttonId}
                  onClick={() => setExpandedId(expanded ? null : id)}
                  type="button"
                >
                  {question}
                  <span aria-hidden="true" className={styles.icon} />
                </button>
              </h3>
              <div
                aria-hidden={!expanded}
                aria-labelledby={buttonId}
                className={styles.answer}
                id={panelId}
                inert={!expanded}
                role="region"
              >
                <div className={styles.clip}>
                  <div className={styles.answerContent}>
                    {paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {points?.length ? (
                      <ul>
                        {points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
