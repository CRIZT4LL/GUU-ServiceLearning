import react from '@vitejs/plugin-react'
import { createLogger, defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { API_PORT = '3001' } = loadEnv(mode, process.cwd(), 'API_')
  const proxy = { '/api': { target: `http://127.0.0.1:${API_PORT}` } }
  const logger = createLogger()
  const logError = logger.error.bind(logger)
  logger.error = (message, options) => {
    if (message.includes('http proxy error: /api/v1/admin/')) {
      logError('Локальный API административной панели недоступен.', {
        timestamp: options?.timestamp,
      })
      return
    }
    logError(message, options)
  }

  return {
    plugins: [react()],
    customLogger: logger,
    server: { proxy },
    preview: { proxy },
  }
})
