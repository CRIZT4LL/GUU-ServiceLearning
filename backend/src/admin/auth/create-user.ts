import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { Pool } from 'pg'
import { readDatabaseUrl } from '../../config.js'
import { hashPassword, isNewPassword, normalizeUsername } from './password.js'
import { createAdminAuthRepository } from './repository.js'

class CliError extends Error {}

async function ask(prompt: string, hidden = false) {
  const output = hidden
    ? new Writable({
        write(_chunk, _encoding, callback) {
          callback()
        },
      })
    : stdout
  const input = createInterface({ input: stdin, output, terminal: true, historySize: 0 })
  const controller = new AbortController()
  input.on('SIGINT', () => controller.abort())
  input.once('close', () => controller.abort())

  try {
    if (hidden) stdout.write(prompt)
    return await input.question(hidden ? '' : prompt, { signal: controller.signal })
  } catch (error) {
    if (controller.signal.aborted) throw new CliError('Ввод отменён.')
    throw error
  } finally {
    input.close()
    if (hidden) stdout.write('\n')
  }
}

async function readCredentials() {
  const username = normalizeUsername(await ask('Логин сотрудника: '))
  if (!username) {
    throw new CliError(
      'Допустимы 3–64 символа из латинских букв, цифр, точки, дефиса и подчёркивания. Начните логин с буквы или цифры.',
    )
  }

  const password = await ask('Пароль: ', true)
  if (!isNewPassword(password)) {
    throw new CliError('Пароль должен содержать от 15 до 128 символов и занимать до 512 байт.')
  }

  if ((await ask('Повторите пароль: ', true)) !== password) {
    throw new CliError('Пароли не совпадают.')
  }

  return { username, hash: await hashPassword(password) }
}

async function run() {
  if (!stdin.isTTY || !stdout.isTTY || process.argv.length > 2) {
    throw new CliError('Запустите команду без аргументов в интерактивном терминале.')
  }

  let databaseUrl: string
  try {
    databaseUrl = readDatabaseUrl()
  } catch {
    throw new CliError('Укажите DATABASE_URL в окружении.')
  }

  const { username, hash } = await readCredentials()
  const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 })
  try {
    const created = await createAdminAuthRepository(pool).createUser(username, hash)
    if (!created) throw new CliError('Учётная запись с таким логином уже существует.')

    console.log('Учётная запись сотрудника создана.')
  } finally {
    await pool.end()
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof CliError ? error.message : 'Не удалось создать учётную запись.')
  process.exitCode = 1
})
