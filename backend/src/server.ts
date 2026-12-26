import { Pool } from 'pg'
import { createApp } from './app.js'
import { readAppConfig, readDatabaseUrl } from './config.js'
import { createSubmissionRepository } from './repositories/submissions.js'

async function start() {
  const config = readAppConfig()
  const pool = new Pool({
    connectionString: readDatabaseUrl(),
    connectionTimeoutMillis: 2500,
    statement_timeout: 6000,
    idle_in_transaction_session_timeout: 8000,
    max: 5,
  })
  const app = await createApp(config, createSubmissionRepository(pool), true, pool)
  pool.on('error', () => app.log.error('PostgreSQL connection error'))
  app.addHook('onClose', async () => pool.end())
  try {
    await app.listen({ host: '127.0.0.1', port: config.port })
  } catch {
    await app.close()
    throw new Error('Не удалось открыть локальный порт API.')
  }
  const close = () => {
    void app.close().catch(() => {
      app.log.error('API shutdown failed')
      process.exitCode = 1
    })
  }
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}

start().catch(() => {
  console.error('Не удалось запустить API. Проверьте конфигурацию и доступность локального порта.')
  process.exitCode = 1
})
