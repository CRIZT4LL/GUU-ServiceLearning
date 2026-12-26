import type { Pool } from 'pg'
import { inTransaction } from '../../db/transaction.js'

export interface AdminIdentity {
  id: string
  username: string
}

interface AdminAccount extends AdminIdentity {
  password_hash: string
}

interface ActiveSession extends AdminIdentity {
  expires_at: Date
}

export function createAdminAuthRepository(pool: Pool) {
  return {
    async findAccount(username: string) {
      const { rows } = await pool.query<AdminAccount>(
        'SELECT id, username, password_hash FROM admin_users WHERE username = $1',
        [username],
      )
      return rows[0]
    },

    async createUser(username: string, hash: string) {
      const result = await pool.query(
        `INSERT INTO admin_users (username, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (username) DO NOTHING`,
        [username, hash],
      )
      return result.rowCount === 1
    },

    async startSession(userId: string, tokenHash: Buffer, ttlSeconds: number, previous?: Buffer) {
      return inTransaction(pool, async (client) => {
        await client.query('DELETE FROM admin_sessions WHERE expires_at <= now()')
        if (previous) {
          await client.query('DELETE FROM admin_sessions WHERE token_hash = $1', [previous])
        }

        const { rows } = await client.query<Pick<ActiveSession, 'expires_at'>>(
          `INSERT INTO admin_sessions (user_id, token_hash, expires_at)
           VALUES ($1, $2, now() + make_interval(secs => $3::integer))
           RETURNING expires_at`,
          [userId, tokenHash, ttlSeconds],
        )
        return rows[0].expires_at
      })
    },

    async findSession(tokenHash: Buffer) {
      const { rows } = await pool.query<ActiveSession>(
        `SELECT u.id, u.username, s.expires_at
         FROM admin_sessions s
         JOIN admin_users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > now()`,
        [tokenHash],
      )
      return rows[0]
    },

    async revokeSession(tokenHash: Buffer) {
      await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [tokenHash])
    },
  }
}
