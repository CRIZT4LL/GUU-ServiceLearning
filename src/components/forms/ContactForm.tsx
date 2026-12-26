import {
  applicationIntro,
  ConsentField,
  emailField,
  FileField,
  FormControls,
  FormField,
  FormNotice,
  FormSubmit,
  organizationField,
  phoneField,
} from './FormFields'
import type { FieldDefinition } from './FormFields'
import { readFeedbackDraft, validateFeedbackDraft } from './formModel'
import { useClientForm } from './useClientForm'
import styles from './ContactForm.module.css'

const fields: FieldDefinition[] = [
  organizationField,
  { name: 'name', label: 'Имя', autoComplete: 'name', required: true },
  phoneField,
  emailField,
  { name: 'message', label: 'Текст обращения', type: 'textarea', required: true },
]

export function ContactForm() {
  const { errors, notice, pending, clearFieldError, handleSubmit } = useClientForm({
    endpoint: '/api/v1/feedback',
    readDraft: readFeedbackDraft,
    validate: validateFeedbackDraft,
    successNotice: 'Ваше обращение сохранено.',
  })

  return (
    <section aria-labelledby="contact-title" className={styles.contact} id="contacts">
      <div className={styles.layout}>
        <div className={styles.copy}>
          <h2 className={styles.heading} id="contact-title">
            Вы можете написать нам, если у вас остались вопросы
          </h2>
          <p>{applicationIntro}</p>
        </div>
        <form
          aria-label="Форма обратной связи"
          className={styles.form}
          noValidate
          onSubmit={handleSubmit}
        >
          <FormControls pending={pending}>
            {fields.map((field) => (
              <FormField
                error={errors[field.name]}
                field={field}
                key={field.name}
                onChange={() => clearFieldError(field.name)}
              />
            ))}
            <FileField error={errors.attachments} onChange={() => clearFieldError('attachments')} />
            <ConsentField error={errors.consent} onChange={() => clearFieldError('consent')} />
            <FormSubmit label="Оставить обращение" />
          </FormControls>
          <FormNotice notice={notice} />
        </form>
      </div>
    </section>
  )
}
