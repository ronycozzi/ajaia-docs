import { SCHEMA_SQL } from './schema';

export const DB_SCHEMA = 'ajaia_docs';

export type Row = Record<string, unknown>;

/** Minimal database surface the app depends on. Two drivers implement it. */
export interface Db {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
}

async function createPostgresDb(url: string): Promise<Db> {
  const { default: postgres } = await import('postgres');
  // All tables live in their own schema so the app can safely share a database.
  const sql = postgres(url, { ssl: 'require', prepare: false, max: 3, connection: { search_path: DB_SCHEMA } });
  return {
    query: async <T>(text: string, params: unknown[] = []) =>
      (await sql.unsafe(text, params as never[])) as unknown as T[],
    exec: async (text: string) => {
      await sql.unsafe(text);
    },
  };
}

async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) (await import('node:fs')).mkdirSync(dataDir, { recursive: true });
  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  return {
    query: async <T>(text: string, params: unknown[] = []) =>
      (await pg.query<T>(text, params)).rows,
    exec: async (text: string) => {
      await pg.exec(text);
    },
  };
}

const globalForDb = globalThis as unknown as { __dbPromise?: Promise<Db> };

/**
 * Returns a ready (migrated + seeded) database.
 * - DATABASE_URL set  -> hosted Postgres (production / Vercel + Neon)
 * - otherwise         -> embedded Postgres (PGlite) persisted to ./.data
 */
export function getDb(): Promise<Db> {
  if (!globalForDb.__dbPromise) {
    globalForDb.__dbPromise = (async () => {
      // Prefer the direct (unpooled) URL: session settings like search_path need a real session.
      const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
      const db = url
        ? await createPostgresDb(url)
        : await createPgliteDb(process.env.PGLITE_DIR ?? './.data/pglite');
      if (url) await db.exec(`CREATE SCHEMA IF NOT EXISTS ${DB_SCHEMA}`);
      await db.exec(SCHEMA_SQL);
      return db;
    })();
    // Don't cache a failed connection; let the next request retry.
    globalForDb.__dbPromise.catch(() => { globalForDb.__dbPromise = undefined; });
  }
  return globalForDb.__dbPromise;
}

/** Test helper: use a fresh in-memory database. */
export async function useInMemoryDbForTests(): Promise<Db> {
  const db = await createPgliteDb();
  await db.exec(SCHEMA_SQL);
  globalForDb.__dbPromise = Promise.resolve(db);
  return db;
}
