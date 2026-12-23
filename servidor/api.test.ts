import { beforeEach, describe, expect, it } from 'vitest';
import { diagnosticoExemplo } from '../src/exemplo';
import { lerDiagnostico } from '../src/modelo';
import { aplicar, diferencas, type Op } from '../src/sync';
import type { Diagnostico } from '../src/tipos';
import { tratar } from './api';
import { bancoLocal } from './pglite';

const SENHA = 'senha-ficticia-de-teste';
let banco: Awaited<ReturnType<typeof bancoLocal>>;
beforeEach(async () => { banco = await bancoLocal(); });

async function chamar(rota: string, { cookie = '', corpo, cab = {}, senha = SENHA }: { cookie?: string; corpo?: unknown; cab?: Record<string, string>; senha?: string } = {}) {
  const r = await tratar(new Request(`https://site.test/api/${rota}`, {
    method: corpo ? 'POST' : 'GET', body: corpo ? JSON.stringify(corpo) : undefined,
    headers: { cookie, ...(corpo ? { 'content-type': 'application/json' } : {}), ...cab },
  }), banco, { senha });
  return { status: r.status, corpo: await r.json(), set: r.headers.get('set-cookie') ?? '' };
}
const entrar = async (corpo: object) => (await chamar('entrar', { corpo })).set.split(';')[0];
const coord = () => entrar({ senha: SENHA });
async function head(c: string, area: string) {
  const { corpo } = await chamar('acesso', { cookie: c, corpo: { area, acao: 'gerar' } });
  return { token: corpo.token as string, cookie: await entrar({ token: corpo.token }) };
}
const campo = (id: string, caminho: string[], valor: unknown): Op => ({ t: 'campo', id, caminho, valor });
const gravar = (cookie: string, ...ops: unknown[]) => chamar('gravar', { cookie, corpo: { ops } });

describe('entrada', () => {
  it('nega tudo sem sessão', async () => {
    expect((await chamar('estado')).status).toBe(401);
    for (const r of ['gravar', 'acesso', 'sair']) expect((await chamar(r, { corpo: { ops: [] } })).status).toBe(401);
    expect((await chamar('estado', { cookie: `sessao=${'a'.repeat(43)}` })).status).toBe(401);
  });
  it('recusa senha errada, ausente ou curta demais', async () => {
    expect((await chamar('entrar', { corpo: { senha: 'x' } })).status).toBe(401);
    expect((await chamar('entrar', { corpo: { senha: '' }, senha: '' })).status).toBe(503);
    expect((await chamar('entrar', { corpo: { senha: 'curta' }, senha: 'curta' })).status).toBe(503);
  });
  it('usa cookie protegido e guarda só o hash', async () => {
    const r = await chamar('entrar', { corpo: { senha: SENHA } });
    expect(r.set).toMatch(/HttpOnly; SameSite=Strict.*Secure/);
    const { rows } = await banco.pg.query<{ token_hash: string }>('SELECT token_hash FROM sessoes');
    expect(r.set).not.toContain(rows[0].token_hash);
  });
  it('recusa outra origem', async () => {
    expect((await chamar('entrar', { corpo: { senha: SENHA }, cab: { origin: 'https://outro.test' } })).status).toBe(403);
  });
  it('sessão vencida ou encerrada deixa de valer', async () => {
    const c = await coord();
    await chamar('sair', { cookie: c, corpo: {} });
    expect((await chamar('estado', { cookie: c })).status).toBe(401);
    const d = await coord();
    await banco.pg.exec("UPDATE sessoes SET expira_em = now() - interval '1 second'");
    expect((await chamar('estado', { cookie: d })).status).toBe(401);
  });
});

describe('permissões do head', () => {
  it('vê só a própria área, sem notas, observações nem ações', async () => {
    const c = await coord();
    await gravar(c, campo('area-1', ['avaliacoes', 'discovery'], { nota: 2, justificativa: 'SIGILO' }),
      campo('area-1', ['respostas', 'b1q1', 'observacao'], 'SIGILO'), campo('area-2', ['head'], 'SIGILO'),
      { t: 'acao', dimensao: 'discovery', valor: 'SIGILO' });
    const h = await head(c, 'area-1');
    const r = await chamar('estado', { cookie: h.cookie });
    expect(r.corpo.dados.areas.map((a: { id: string }) => a.id)).toEqual(['area-1']);
    expect(JSON.stringify(r.corpo)).not.toContain('SIGILO');
    const g = await gravar(h.cookie, campo('area-1', ['head'], 'Nome'));
    expect(JSON.stringify(g.corpo)).not.toContain('SIGILO');
    expect(r.corpo.acessos).toEqual({});
  });
  it('não altera outra área nem campos da coordenação, e nada é gravado pela metade', async () => {
    const c = await coord();
    const h = await head(c, 'area-1');
    const proibidas: unknown[] = [
      campo('area-2', ['head'], 'x'), campo('area-1', ['nome'], 'x'), campo('area-1', ['data'], '2026-01-01'),
      campo('area-1', ['avaliacoes', 'discovery'], { nota: 5 }), campo('area-1', ['respostas', 'b1q1', 'observacao'], 'x'),
      campo('area-1', ['status'], 'a-agendar'), { t: 'excluir', id: 'area-1' }, { t: 'criar', area: { id: 'z' } }, { t: 'acao', dimensao: 'discovery', valor: 'x' },
    ];
    for (const op of proibidas) expect((await gravar(h.cookie, campo('area-1', ['head'], 'PARCIAL'), op)).status).toBe(403);
    expect((await chamar('acesso', { cookie: h.cookie, corpo: { area: 'area-2', acao: 'gerar' } })).status).toBe(403);
    expect(JSON.stringify((await chamar('estado', { cookie: c })).corpo)).not.toContain('PARCIAL');
  });
  it('gravação do head preserva notas e observações da coordenação', async () => {
    const c = await coord();
    await gravar(c, campo('area-1', ['avaliacoes', 'discovery'], { nota: 2 }), campo('area-1', ['respostas', 'b1q1', 'observacao'], 'obs'));
    const h = await head(c, 'area-1');
    await gravar(h.cookie, campo('area-1', ['respostas', 'b1q1', 'resposta'], 'fala'));
    const a = (await chamar('estado', { cookie: c })).corpo.dados.areas[0];
    expect(a.respostas.b1q1).toEqual({ resposta: 'fala', observacao: 'obs', retomar: false });
    expect(a.avaliacoes.discovery.nota).toBe(2);
  });
  it('gerar outro link ou revogar derruba link e sessão antigos', async () => {
    const c = await coord();
    const h1 = await head(c, 'area-1');
    const h2 = await head(c, 'area-1');
    expect((await chamar('estado', { cookie: h1.cookie })).status).toBe(401);
    expect((await chamar('entrar', { corpo: { token: h1.token } })).status).toBe(401);
    expect((await chamar('estado', { cookie: h2.cookie })).status).toBe(200);
    await chamar('acesso', { cookie: c, corpo: { area: 'area-1', acao: 'revogar' } });
    expect((await chamar('estado', { cookie: h2.cookie })).status).toBe(401);
    expect((await chamar('entrar', { corpo: { token: h2.token } })).status).toBe(401);
  });
});

describe('gravação', () => {
  it('campos inválidos são recusados', async () => {
    const c = await coord();
    for (const p of [['id'], ['__proto__'], ['respostas', '__proto__', 'resposta'], ['raci', 'celulas', 'priorizar', '__proto__'], ['ultimoPasso'], 'nome']) {
      expect((await gravar(c, { t: 'campo', id: 'area-1', caminho: p, valor: 'x' })).status).toBe(400);
    }
    expect((await gravar(c, campo('area-1', ['contexto'], 'x'.repeat(100_001)))).status).toBe(413);
  });
  it('edições simultâneas em campos diferentes convivem', async () => {
    const c = await coord();
    const h = await head(c, 'area-1');
    await Promise.all([gravar(c, campo('area-1', ['contexto'], 'A')), gravar(h.cookie, campo('area-1', ['produtos'], 'B'))]);
    expect((await chamar('estado', { cookie: c })).corpo.dados.areas[0]).toMatchObject({ contexto: 'A', produtos: 'B' });
  });
  it('um diagnóstico inteiro chega igual ao servidor', async () => {
    const c = await coord();
    const base = lerDiagnostico((await chamar('estado', { cookie: c })).corpo.dados);
    const alvo: Diagnostico = lerDiagnostico(JSON.parse(JSON.stringify({ ...diagnosticoExemplo(), acoes: { discovery: 'x' } })));
    // metade substitui áreas existentes, metade é criada
    alvo.areas.slice(0, 4).forEach((a, i) => { a.id = `area-${i + 1}`; });
    alvo.squads.forEach((s) => { s.areaId = s.areaId.replace('exemplo-', 'area-'); });
    const r = await gravar(c, ...diferencas(base, alvo));
    expect(r.status).toBe(200);
    const veio = lerDiagnostico(r.corpo.dados);
    expect(diferencas(veio, alvo)).toEqual([]);
    expect(diferencas(aplicar(base, diferencas(base, alvo)), alvo)).toEqual([]);
  });
  it('só responde o estado completo quando algo mudou', async () => {
    const c = await coord();
    const { revisao } = (await chamar('estado', { cookie: c })).corpo;
    expect((await chamar(`estado?revisao=${revisao}`, { cookie: c })).corpo).toEqual({ igual: true });
    await gravar(c, campo('area-1', ['head'], 'x'));
    expect((await chamar(`estado?revisao=${revisao}`, { cookie: c })).corpo.dados).toBeTruthy();
  });
  it('área excluída não ressuscita nem derruba a gravação', async () => {
    const c = await coord();
    await gravar(c, { t: 'excluir', id: 'area-3' });
    const r = await gravar(c, campo('area-3', ['head'], 'x'), campo('area-4', ['head'], 'y'));
    expect(r.corpo.dados.areas).toHaveLength(7);
    expect(r.corpo.dados.areas[2].head).toBe('y');
  });
});

describe('squads', () => {
  const pessoa = (id: string, nome: string): Op => ({ t: 'pessoa', pessoa: { id, nome } });
  const squad = (id: string, areaId: string, ...integrantes: [string, string][]) =>
    ({ t: 'criarSquad', squad: { id, areaId, nome: `Squad ${id}`, descricao: '', integrantes: integrantes.map(([pessoaId, papel]) => ({ pessoaId, papel })) } });
  const dados = async (cookie: string) => (await chamar('estado', { cookie })).corpo.dados as Diagnostico;
  async function duasSquads() {
    const c = await coord();
    const r = await gravar(c, pessoa('p1', 'Carlos Reis'), pessoa('p2', 'Carlos Reis'), pessoa('p3', 'SIGILO'),
      squad('s1', 'area-1', ['p1', 'abap-dev'], ['p2', 'qa']), squad('s2', 'area-2', ['p1', 'arquiteto'], ['p3', 'head']));
    expect(r.status).toBe(200);
    return c;
  }

  it('grava vínculos, distingue homônimos e aceita reenvio', async () => {
    const c = await duasSquads();
    await gravar(c, pessoa('p1', 'Outro nome'), squad('s1', 'area-1', ['p1', 'abap-dev'], ['p2', 'qa']));
    const d = await dados(c);
    expect(d.squads.map((s) => [s.id, s.areaId, s.integrantes.length])).toEqual([['s1', 'area-1', 2], ['s2', 'area-2', 2]]);
    expect(d.pessoas.filter((p) => p.nome === 'Carlos Reis').map((p) => p.id).sort()).toEqual(['p1', 'p2']);
  });
  it('edita, exclui e retira do cadastro quem ficou sem squad', async () => {
    const c = await duasSquads();
    await gravar(c, { t: 'campoSquad', id: 's1', campo: 'nome', valor: 'Nova' }, { t: 'campoSquad', id: 's1', campo: 'integrantes', valor: [{ pessoaId: 'p1', papel: 'po' }] },
      { t: 'renomearPessoa', id: 'p1', nome: 'Carlos R.' });
    let d = await dados(c);
    expect(d.squads[0]).toMatchObject({ nome: 'Nova', integrantes: [{ pessoaId: 'p1', papel: 'po' }] });
    expect(d.pessoas.map((p) => p.nome).sort()).toEqual(['Carlos R.', 'SIGILO']);
    await gravar(c, { t: 'excluir', id: 'area-2' });
    d = await dados(c);
    expect([d.squads.length, d.pessoas.length]).toEqual([1, 1]);
    // squad excluída por outra pessoa não volta com uma edição atrasada
    await gravar(c, { t: 'excluirSquad', id: 's1' }, { t: 'campoSquad', id: 's1', campo: 'nome', valor: 'x' });
    d = await dados(c);
    expect([d.squads, d.pessoas]).toEqual([[], []]);
  });
  it('recusa nome vazio, pessoa desconhecida e troca de produto', async () => {
    const c = await duasSquads();
    for (const op of [pessoa('p9', ' '), squad('s9', 'area-1', ['nao-existe', 'qa']), squad('s1', 'area-2'),
      { t: 'campoSquad', id: 's1', campo: 'nome', valor: ' ' }, { t: 'campoSquad', id: 's1', campo: 'area_id', valor: 'area-2' }]) {
      expect((await gravar(c, op)).status).toBe(400);
    }
  });
  it('o head vê e altera só as squads do próprio produto', async () => {
    const c = await duasSquads();
    const h = await head(c, 'area-1');
    const d = await dados(h.cookie);
    expect(d.squads.map((s) => s.id)).toEqual(['s1']);
    expect(d.pessoas.map((p) => p.id).sort()).toEqual(['p1', 'p2']);
    expect((await gravar(h.cookie, pessoa('p4', 'Ana'), squad('s3', 'area-1', ['p4', 'po'], ['p1', 'qa']))).status).toBe(200);
    for (const op of [squad('s4', 'area-2'), squad('s4', 'area-1', ['p3', 'qa']), pessoa('p3', 'tentativa'), { t: 'excluirSquad', id: 's2' },
      { t: 'campoSquad', id: 's2', campo: 'nome', valor: 'x' }, { t: 'renomearPessoa', id: 'p1', nome: 'x' }]) {
      const r = await gravar(h.cookie, op);
      expect(r.status).toBe(403);
      expect(JSON.stringify(r.corpo)).not.toContain('SIGILO');
    }
  });
});
