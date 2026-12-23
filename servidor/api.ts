import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { lerArea } from '../src/modelo';
import { DIMENSOES } from '../src/roteiro';
import { caminhoValido, gravarCampo, podeEditar, visivelAoHead, type Op, type Papel } from '../src/sync';
import type { Area } from '../src/tipos';

/** Consulta parametrizada; cada `transacao` usa uma única conexão. */
export type Consulta = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Banco { transacao<T>(f: (q: Consulta) => Promise<T>): Promise<T> }
export interface Ambiente { senha: string | undefined }

const COOKIE = 'sessao';
const DIAS = { coordenacao: 7, head: 30 };
const LIMITES = { corpo: 2_000_000, valor: 100_000, ops: 5_000, areas: 40, senhaMinima: 16 };

class Falha extends Error {
  constructor(readonly status: number, mensagem: string) { super(mensagem); }
}
interface Sessao { papel: Papel; areaId: string | null; hash: string }

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const novoSegredo = () => randomBytes(32).toString('base64url');
const json = (dados: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(dados), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});

function cookie(req: Request, valor: string, segundos: number) {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${segundos}${seguro}`;
}

async function sessao(req: Request, q: Consulta): Promise<Sessao> {
  const valor = /(?:^|;\s*)sessao=([\w-]{20,100})/.exec(req.headers.get('cookie') ?? '')?.[1];
  if (valor) {
    const h = hash(valor);
    const [s] = await q<{ papel: Papel; area_id: string | null }>(
      'SELECT papel, area_id FROM sessoes WHERE token_hash = $1 AND expira_em > now()', [h]);
    if (s) return { papel: s.papel, areaId: s.area_id, hash: h };
  }
  throw new Falha(401, 'Entre para continuar.');
}

async function corpo(req: Request): Promise<Record<string, unknown>> {
  // SameSite já barra outros sites; exigir JSON e a mesma origem é a segunda barreira.
  const origem = req.headers.get('origin');
  if (origem && new URL(origem).host !== new URL(req.url).host) throw new Falha(403, 'Origem não permitida.');
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Falha(415, 'Envie JSON.');
  const t = await req.text();
  if (t.length > LIMITES.corpo) throw new Falha(413, 'Conteúdo grande demais.');
  try {
    const v: unknown = JSON.parse(t);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch { /* cai no erro abaixo */ }
  throw new Falha(400, 'JSON inválido.');
}

async function estado(q: Consulta, s: Sessao) {
  const [c] = await q<{ revisao: string | number; acoes: Record<string, string> }>('SELECT revisao, acoes FROM controle WHERE id = 1');
  const coord = s.papel === 'coordenacao';
  const linhas = await q<{ id: string; dados: unknown }>(
    coord ? 'SELECT id, dados FROM areas ORDER BY ordem' : 'SELECT id, dados FROM areas WHERE id = $1', coord ? [] : [s.areaId]);
  const areas = linhas.map((l) => {
    const a = { ...lerArea(l.dados, ''), id: l.id, nome: nomeDe(l.dados) };
    return coord ? a : visivelAoHead(a);
  });
  const acessos = coord
    ? await q<{ area_id: string; criado_em: Date | string; ultimo_uso: Date | string | null }>('SELECT area_id, criado_em, ultimo_uso FROM acessos') : [];
  return {
    papel: s.papel, revisao: Number(c.revisao),
    dados: { versao: 1, areas, acoes: coord ? c.acoes : {} },
    acessos: Object.fromEntries(acessos.map((a) => [a.area_id, { criadoEm: a.criado_em, ultimoUso: a.ultimo_uso }])),
  };
}
// lerArea troca nome vazio por um padrão; aqui o vazio digitado é preservado.
const nomeDe = (d: unknown) => { const n = (d as { nome?: unknown } | null)?.nome; return typeof n === 'string' ? n : ''; };

async function entrar(req: Request, q: Consulta, amb: Ambiente) {
  const b = await corpo(req);
  let papel: Papel;
  let areaId: string | null = null;
  if (typeof b.token === 'string') {
    const [a] = await q<{ area_id: string }>('UPDATE acessos SET ultimo_uso = now() WHERE token_hash = $1 RETURNING area_id', [hash(b.token)]);
    if (!a) throw new Falha(401, 'Este link não vale mais. Peça um novo à coordenação.');
    papel = 'head';
    areaId = a.area_id;
  } else {
    if (!amb.senha || amb.senha.length < LIMITES.senhaMinima) {
      throw new Falha(503, `Falta configurar SENHA_COORDENACAO no Netlify, com pelo menos ${LIMITES.senhaMinima} caracteres.`);
    }
    const confere = timingSafeEqual(Buffer.from(hash(String(b.senha ?? ''))), Buffer.from(hash(amb.senha)));
    if (!confere) throw new Falha(401, 'Senha incorreta.');
    papel = 'coordenacao';
  }
  const segredo = novoSegredo();
  await q('DELETE FROM sessoes WHERE expira_em <= now()');
  await q("INSERT INTO sessoes (token_hash, papel, area_id, expira_em) VALUES ($1, $2, $3, now() + $4 * interval '1 day')",
    [hash(segredo), papel, areaId, DIAS[papel]]);
  return json({ papel }, 200, { 'set-cookie': cookie(req, segredo, DIAS[papel] * 86_400) });
}

async function gravar(q: Consulta, s: Sessao, ops: unknown) {
  if (!Array.isArray(ops) || ops.length > LIMITES.ops) throw new Falha(400, 'Alterações inválidas.');
  // Bloqueia a linha de controle: gravações simultâneas entram em fila.
  const [c] = await q<{ acoes: Record<string, string> }>('UPDATE controle SET revisao = revisao + 1 WHERE id = 1 RETURNING acoes');
  const coord = s.papel === 'coordenacao';
  const areas = new Map<string, Area>();
  const buscar = async (id: string) => {
    if (!areas.has(id)) {
      const [l] = await q<{ dados: unknown }>('SELECT dados FROM areas WHERE id = $1', [id]);
      if (!l) return undefined; // produto excluído por outra pessoa
      areas.set(id, { ...lerArea(l.dados, ''), id, nome: nomeDe(l.dados) });
    }
    return areas.get(id);
  };
  const acoes = { ...c.acoes };
  let mudouAcoes = false;
  for (const op of ops as Op[]) {
    if (!op || typeof op !== 'object') throw new Falha(400, 'Alteração inválida.');
    if (op.t === 'campo') {
      if (typeof op.id !== 'string' || !caminhoValido(op.caminho)) throw new Falha(400, 'Campo desconhecido.');
      if ((JSON.stringify(op.valor) ?? '').length > LIMITES.valor) throw new Falha(413, 'Texto grande demais em um dos campos.');
      if (!coord && (op.id !== s.areaId || !podeEditar(s.papel, op.caminho, op.valor))) throw new Falha(403, 'Sem permissão para esta alteração.');
      const a = await buscar(op.id);
      if (a) areas.set(op.id, gravarCampo(a, op.caminho, op.valor));
      continue;
    }
    if (!coord) throw new Falha(403, 'Sem permissão para esta alteração.');
    if (op.t === 'criar') {
      const a = lerArea(op.area);
      if (!/^[\w-]{1,60}$/.test(a.id)) throw new Falha(400, 'Identificador inválido.');
      const [{ n }] = await q<{ n: number }>('SELECT count(*)::int AS n FROM areas');
      if (n >= LIMITES.areas) throw new Falha(400, `O limite é de ${LIMITES.areas} produtos.`);
      await q('INSERT INTO areas (id, dados) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [a.id, JSON.stringify(a)]);
    } else if (op.t === 'excluir') {
      areas.delete(String(op.id));
      await q('DELETE FROM areas WHERE id = $1', [String(op.id)]);
    } else if (op.t === 'acao' && DIMENSOES.some((d) => d.id === op.dimensao)) {
      if (typeof op.valor === 'string') acoes[op.dimensao] = op.valor.slice(0, 5_000);
      else delete acoes[op.dimensao];
      mudouAcoes = true;
    } else throw new Falha(400, 'Alteração desconhecida.');
  }
  for (const [id, a] of areas) {
    const limpa = { ...lerArea(a, ''), id, nome: nomeDe(a) };
    await q('UPDATE areas SET dados = $2, atualizado_em = now() WHERE id = $1', [id, JSON.stringify(limpa)]);
  }
  if (mudouAcoes) await q('UPDATE controle SET acoes = $1 WHERE id = 1', [JSON.stringify(acoes)]);
}

async function acesso(q: Consulta, s: Sessao, b: Record<string, unknown>) {
  if (s.papel !== 'coordenacao') throw new Falha(403, 'Só a coordenação gerencia acessos.');
  const id = String(b.area ?? '');
  // Trocar ou revogar o link também encerra as sessões abertas com ele.
  await q('DELETE FROM sessoes WHERE area_id = $1', [id]);
  if (b.acao === 'revogar') {
    await q('DELETE FROM acessos WHERE area_id = $1', [id]);
    return {};
  }
  if (b.acao !== 'gerar') throw new Falha(400, 'Ação desconhecida.');
  if (!(await q('SELECT 1 FROM areas WHERE id = $1', [id])).length) throw new Falha(404, 'Produto não encontrado.');
  const token = novoSegredo();
  await q(`INSERT INTO acessos (area_id, token_hash) VALUES ($1, $2)
    ON CONFLICT (area_id) DO UPDATE SET token_hash = excluded.token_hash, criado_em = now(), ultimo_uso = NULL`, [id, hash(token)]);
  return { token };
}

export async function tratar(req: Request, banco: Banco, amb: Ambiente): Promise<Response> {
  const url = new URL(req.url);
  const rota = `${req.method} ${url.pathname.replace(/\/$/, '')}`;
  try {
    return await banco.transacao(async (q) => {
      if (rota === 'POST /api/entrar') return entrar(req, q, amb);
      const s = await sessao(req, q);
      switch (rota) {
        case 'GET /api/estado': {
          const [c] = await q<{ revisao: string | number }>('SELECT revisao FROM controle WHERE id = 1');
          if (url.searchParams.get('revisao') === String(c.revisao)) return json({ igual: true });
          return json(await estado(q, s));
        }
        case 'POST /api/gravar':
          await gravar(q, s, (await corpo(req)).ops);
          return json(await estado(q, s));
        case 'POST /api/acesso': {
          const r = await acesso(q, s, await corpo(req));
          await q('UPDATE controle SET revisao = revisao + 1 WHERE id = 1');
          return json({ ...r, ...(await estado(q, s)) });
        }
        case 'POST /api/sair':
          await corpo(req);
          await q('DELETE FROM sessoes WHERE token_hash = $1', [s.hash]);
          return json({}, 200, { 'set-cookie': cookie(req, '', 0) });
        default:
          throw new Falha(404, 'Endereço não encontrado.');
      }
    });
  } catch (e) {
    if (e instanceof Falha) return json({ erro: e.message }, e.status);
    console.error('Falha na API', rota, e);
    return json({ erro: 'O servidor falhou. Tente de novo em instantes.' }, 500);
  }
}
