import { getDatabase } from '@netlify/database';
import { tratar, type Banco, type Consulta } from './api';

const banco: Banco = {
  async transacao(f) {
    const c = await getDatabase().pool.connect();
    const q: Consulta = async (sql, params) => (await c.query(sql, params)).rows as never;
    try {
      await c.query('BEGIN');
      const r = await f(q);
      await c.query('COMMIT');
      return r;
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      c.release();
    }
  },
};

export const responder = (req: Request) => tratar(req, banco, { senha: process.env.SENHA_COORDENACAO });
