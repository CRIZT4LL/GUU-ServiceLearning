import { Link } from 'react-router'
import { applicationIntro } from '../components/forms/FormFields'
import { TaskForm } from '../components/forms/TaskForm'
import styles from './TaskPage.module.css'

export function TaskPage() {
  return (
    <section aria-labelledby="task-title" className={styles.page}>
      <div className={styles.layout}>
        <div className={styles.copy}>
          <h1 className={styles.title} id="task-title">
            Форма заявки на реализацию социальной задачи
          </h1>
          <p>{applicationIntro}</p>
          <Link className={styles.back} to="/">
            <span aria-hidden="true" className={styles.arrow} />
            Перейти на главную
          </Link>
        </div>
        <TaskForm />
      </div>
    </section>
  )
}
