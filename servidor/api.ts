import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { LIMITE_INTEGRANTES, lerArea, lerIntegrantes, lerPessoa, lerSquad } from '../src/modelo';
import { DIMENSOES } from '../src/roteiro';
import { caminhoValido, gravarCampo, podeEditar, visivelAoHead, type Op, type Papel } from '../src/sync';
import type { Area, Integrante, Pessoa, Squad } from '../src/tipos';

/** Consulta parametrizada; cada `transacao` usa uma única conexão. */
export type Consulta = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Banco { transacao<T>(f: (q: Consulta) => Promise<T>): Promise<T> }
export interface Ambiente { senha: string | undefined }

const COOKIE = 'sessao';
const DIAS = { coordenacao: 7, head: 30 };
const LIMITES = { corpo: 2_000_000, valor: 100_000, ops: 5_000, areas: 40, squads: 400, senhaMinima: 16 };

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
  const { squads, pessoas } = await lerSquads(q, coord ? null : s.areaId);
  const acessos = coord
    ? await q<{ area_id: string; criado_em: Date | string; ultimo_uso: Date | string | null }>('SELECT area_id, criado_em, ultimo_uso FROM acessos') : [];
  return {
    papel: s.papel, revisao: Number(c.revisao),
    dados: { versao: 1, areas, acoes: coord ? c.acoes : {}, squads, pessoas },
    acessos: Object.fromEntries(acessos.map((a) => [a.area_id, { criadoEm: a.criado_em, ultimoUso: a.ultimo_uso }])),
  };
}
/** Com `areaId`, devolve só as squads do produto e as pessoas que atuam nele. */
async function lerSquads(q: Consulta, areaId: string | null): Promise<{ squads: Squad[]; pessoas: Pessoa[] }> {
  const linhas = await q<{ id: string; area_id: string; nome: string; descricao: string }>(
    'SELECT id, area_id, nome, descricao FROM squads WHERE $1::text IS NULL OR area_id = $1 ORDER BY ordem', [areaId]);
  const vinculos = await q<{ squad_id: string; pessoa_id: string; papel: Integrante['papel']; nome: string }>(
    `SELECT i.squad_id, i.pessoa_id, i.papel, p.nome FROM squad_integrantes i
      JOIN squads s ON s.id = i.squad_id JOIN pessoas p ON p.id = i.pessoa_id
      WHERE $1::text IS NULL OR s.area_id = $1 ORDER BY i.squad_id, i.posicao`, [areaId]);
  const porSquad = new Map(linhas.map((l): [string, Squad] => [l.id, { id: l.id, areaId: l.area_id, nome: l.nome, descricao: l.descricao, integrantes: [] }]));
  for (const v of vinculos) porSquad.get(v.squad_id)?.integrantes.push({ pessoaId: v.pessoa_id, papel: v.papel });
  return {
    squads: [...porSquad.values()],
    pessoas: [...new Map(vinculos.map((v) => [v.pessoa_id, { id: v.pessoa_id, nome: v.nome }])).values()],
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

const ID = /^[\w-]{1,60}$/;
const SEM_PERMISSAO = 'Sem permissão para esta alteração.';

/** Alterações de squads e pessoas. O head só mexe nas squads do próprio produto. */
function gravadorDeSquads(q: Consulta, s: Sessao) {
  const coord = s.papel === 'coordenacao';
  const liberadas = new Set<string>();
  const atuaNoProduto = async (id: string) => (await q(
    'SELECT 1 FROM squad_integrantes i JOIN squads s ON s.id = i.squad_id WHERE i.pessoa_id = $1 AND s.area_id = $2 LIMIT 1', [id, s.areaId])).length > 0;

  const gravarIntegrantes = async (squadId: string, integrantes: Integrante[]) => {
    if (integrantes.length > LIMITE_INTEGRANTES) throw new Falha(400, `O limite é de ${LIMITE_INTEGRANTES} integrantes por squad.`);
    const ids = [...new Set(integrantes.map((i) => i.pessoaId))];
    if (!coord) for (const id of ids) if (!liberadas.has(id) && !(await atuaNoProduto(id))) throw new Falha(403, SEM_PERMISSAO);
    const [{ n }] = await q<{ n: number }>(
      'SELECT count(*)::int AS n FROM pessoas WHERE id IN (SELECT jsonb_array_elements_text($1::jsonb))', [JSON.stringify(ids)]);
    if (n !== ids.length) throw new Falha(400, 'Pessoa desconhecida na squad.');
    await q('DELETE FROM squad_integrantes WHERE squad_id = $1', [squadId]);
    await q(`INSERT INTO squad_integrantes (squad_id, pessoa_id, papel, posicao)
      SELECT $1, x."pessoaId", x.papel, x.posicao FROM jsonb_to_recordset($2::jsonb) AS x("pessoaId" text, papel text, posicao int)`,
      [squadId, JSON.stringify(integrantes.map((i, posicao) => ({ ...i, posicao })))]);
  };
  const buscar = async (id: unknown) => {
    const [l] = await q<{ area_id: string }>('SELECT area_id FROM squads WHERE id = $1', [String(id)]);
    if (l && !coord && l.area_id !== s.areaId) throw new Falha(403, SEM_PERMISSAO);
    return l; // undefined: squad excluída por outra pessoa
  };

  return async (op: Op): Promise<boolean> => {
    if (op.t === 'pessoa') {
      const p = lerPessoa(op.pessoa);
      if (!ID.test(p.id) || !p.nome) throw new Falha(400, 'Informe o nome da pessoa.');
      const [ja] = await q<{ nome: string }>('SELECT nome FROM pessoas WHERE id = $1', [p.id]);
      if (!ja) await q('INSERT INTO pessoas (id, nome) VALUES ($1, $2)', [p.id, p.nome]);
      // Sem isto, um head descobriria pessoas de outros produtos.
      else if (!coord && ja.nome !== p.nome && !(await atuaNoProduto(p.id))) throw new Falha(403, SEM_PERMISSAO);
      liberadas.add(p.id);
    } else if (op.t === 'renomearPessoa') {
      // O nome vale em todos os produtos, por isso só a coordenação corrige.
      if (!coord) throw new Falha(403, SEM_PERMISSAO);
      const { nome } = lerPessoa(op);
      if (!nome) throw new Falha(400, 'Informe o nome da pessoa.');
      await q('UPDATE pessoas SET nome = $2 WHERE id = $1', [String(op.id), nome]);
    } else if (op.t === 'criarSquad') {
      const x = lerSquad(op.squad);
      if (!ID.test(x.id)) throw new Falha(400, 'Identificador inválido.');
      if (!x.nome) throw new Falha(400, 'Informe o nome da squad.');
      if (!coord && x.areaId !== s.areaId) throw new Falha(403, SEM_PERMISSAO);
      if (!(await q('SELECT 1 FROM areas WHERE id = $1', [x.areaId])).length) return true; // produto excluído por outra pessoa
      const [{ n }] = await q<{ n: number }>('SELECT count(*)::int AS n FROM squads');
      if (n >= LIMITES.squads) throw new Falha(400, `O limite é de ${LIMITES.squads} squads.`);
      // Reenvio depois de uma resposta perdida: vale o conteúdo mais novo, sem trocar de produto.
      const gravada = await q(`INSERT INTO squads (id, area_id, nome, descricao) VALUES ($1, $2, $3, $4)
        ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, descricao = excluded.descricao, atualizado_em = now()
        WHERE squads.area_id = excluded.area_id RETURNING id`, [x.id, x.areaId, x.nome, x.descricao]);
      if (!gravada.length) throw new Falha(400, 'Identificador inválido.');
      await gravarIntegrantes(x.id, x.integrantes);
    } else if (op.t === 'campoSquad') {
      if (!(await buscar(op.id))) return true;
      if (op.campo === 'integrantes') {
        if (!Array.isArray(op.valor)) throw new Falha(400, 'Integrantes inválidos.');
        await gravarIntegrantes(op.id, lerIntegrantes(op.valor));
      } else if (op.campo === 'nome') {
        const { nome } = lerSquad({ nome: op.valor });
        if (!nome) throw new Falha(400, 'Informe o nome da squad.');
        await q('UPDATE squads SET nome = $2 WHERE id = $1', [op.id, nome]);
      } else if (op.campo === 'descricao' && typeof op.valor === 'string') {
        await q('UPDATE squads SET descricao = $2 WHERE id = $1', [op.id, lerSquad({ descricao: op.valor }).descricao]);
      } else throw new Falha(400, 'Campo desconhecido.');
      await q('UPDATE squads SET atualizado_em = now() WHERE id = $1', [op.id]);
    } else if (op.t === 'excluirSquad') {
      if (await buscar(op.id)) await q('DELETE FROM squads WHERE id = $1', [op.id]);
    } else return false;
    return true;
  };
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
  let mudouVinculos = false;
  const gravarSquad = gravadorDeSquads(q, s);
  for (const op of ops as Op[]) {
    if (!op || typeof op !== 'object') throw new Falha(400, 'Alteração inválida.');
    if (op.t === 'campo') {
      if (typeof op.id !== 'string' || !caminhoValido(op.caminho)) throw new Falha(400, 'Campo desconhecido.');
      if ((JSON.stringify(op.valor) ?? '').length > LIMITES.valor) throw new Falha(413, 'Texto grande demais em um dos campos.');
      if (!coord && (op.id !== s.areaId || !podeEditar(s.papel, op.caminho, op.valor))) throw new Falha(403, SEM_PERMISSAO);
      const a = await buscar(op.id);
      if (a) areas.set(op.id, gravarCampo(a, op.caminho, op.valor));
      continue;
    }
    if (await gravarSquad(op)) { mudouVinculos = true; continue; }
    if (!coord) throw new Falha(403, SEM_PERMISSAO);
    if (op.t === 'criar') {
      const a = lerArea(op.area);
      if (!ID.test(a.id)) throw new Falha(400, 'Identificador inválido.');
      const [{ n }] = await q<{ n: number }>('SELECT count(*)::int AS n FROM areas');
      if (n >= LIMITES.areas) throw new Falha(400, `O limite é de ${LIMITES.areas} produtos.`);
      await q('INSERT INTO areas (id, dados) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [a.id, JSON.stringify(a)]);
    } else if (op.t === 'excluir') {
      mudouVinculos = true;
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
  // Quem saiu da última squad deixa de existir no cadastro.
  if (mudouVinculos) await q('DELETE FROM pessoas p WHERE NOT EXISTS (SELECT 1 FROM squad_integrantes i WHERE i.pessoa_id = p.id)');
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
