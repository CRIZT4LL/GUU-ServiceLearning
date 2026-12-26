import type { ReactNode } from 'react'
import { statusLabels } from './model'
import type { Status } from './model'
import styles from './Admin.module.css'

export function Loading({ children = 'Загрузка…' }: { children?: ReactNode }) {
  return (
    <p role="status" className={styles.notice}>
      {children}
    </p>
  )
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className={styles.problem}>
      <p>{message}</p>
      {retry && (
        <button className={styles.secondary} onClick={retry} type="button">
          Повторить
        </button>
      )}
    </div>
  )
}

export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className={styles.status} data-status={status}>
      {statusLabels[status]}
    </span>
  )
}
