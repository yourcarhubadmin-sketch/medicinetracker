import pg from "pg";

/**
 * Server-side helpers for the Vercel serverless API (cloud web build).
 * DATABASE_URL + AUTH_SECRET live ONLY in Vercel environment variables -
 * they are never exposed to the browser (§12).
 */

export const DATABASE_URL = process.env.DATABASE_URL;
export const AUTH_SECRET = process.env.AUTH_SECRET;

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is not set in the environment.");
  }
  if (!pool) {
    pool = new pg.Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 1,
    });
  }
  return pool;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query(sql, params);
  return result.rows as T[];
}
