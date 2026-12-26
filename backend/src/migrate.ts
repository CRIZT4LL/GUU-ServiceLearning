import { Pool } from 'pg'
import { migrate } from './db/migrations.js'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.error('Укажите DATABASE_URL для запуска миграций.')
  process.exitCode = 1
} else {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 })

  try {
    const applied = await migrate(pool)
    console.log(
      applied.length ? `Миграции применены: ${applied.join(', ')}` : 'Схема уже обновлена.',
    )
  } catch {
    console.error('Не удалось применить миграции. Проверьте подключение к PostgreSQL и права роли.')
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}
