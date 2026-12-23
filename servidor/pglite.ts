import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Banco } from './api';

/** Postgres em memória com as migrações aplicadas, para testes e desenvolvimento. */
export async function bancoLocal(pasta = 'netlify/database/migrations'): Promise<Banco & { pg: PGlite }> {
  const pg = new PGlite();
  for (const f of readdirSync(pasta).sort()) await pg.exec(readFileSync(join(pasta, f), 'utf8'));
  return { pg, transacao: (f) => pg.transaction((t) => f(async (sql, params) => (await t.query(sql, params)).rows as never)) };
}
