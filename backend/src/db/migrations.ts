import { readdir, readFile } from 'node:fs/promises'
import type { Pool } from 'pg'
import { inTransaction } from './transaction.js'

const migrationDirectory = new URL('../../migrations/', import.meta.url)
const migrationName = /^(\d{3,})_[a-z0-9_]+\.sql$/u

export async function migrate(pool: Pool): Promise<string[]> {
  const files = (await readdir(migrationDirectory))
    .map((filename) => ({ filename, match: migrationName.exec(filename) }))
    .filter(({ match }) => match !== null)
    .map(({ filename, match }) => ({ filename, version: Number(match?.[1]) }))
    .sort((left, right) => left.version - right.version)

  if (!files.length || new Set(files.map(({ version }) => version)).size !== files.length) {
    throw new Error('Migration files must have unique version numbers')
  }

  return inTransaction(pool, async (client) => {
    // Both concurrent migration runs and recording applied versions share this transaction lock.
    await client.query('SELECT pg_advisory_xact_lock($1, $2)', [74135, 1])
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version integer PRIMARY KEY,
        filename text NOT NULL UNIQUE,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `)
    const { rows } = await client.query<{ version: number; filename: string }>(
      'SELECT version, filename FROM schema_migrations',
    )
    const versions = new Map(rows.map(({ version, filename }) => [version, filename]))
    const applied: string[] = []

    for (const { version, filename } of files) {
      const appliedFilename = versions.get(version)
      if (appliedFilename === filename) continue
      if (appliedFilename) throw new Error(`Migration version ${version} already exists`)

      const sql = await readFile(new URL(filename, migrationDirectory), 'utf8')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (version, filename) VALUES ($1, $2)', [
        version,
        filename,
      ])
      applied.push(filename)
    }

    return applied
  })
}
