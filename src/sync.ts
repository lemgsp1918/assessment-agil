import { AVALIACAO_VAZIA, ITEM_VAZIO, lerArea, RESPOSTA_VAZIA } from './modelo';
import { ARTEFATOS, ATIVIDADES_RACI, DIMENSOES, PERGUNTAS } from './roteiro';
import type { Area, Diagnostico } from './tipos';

/**
 * Sincronização por campo, usada no navegador e no servidor.
 * Cada operação grava um valor final, então repetir uma operação é inofensivo,
 * e duas pessoas em campos diferentes do mesmo produto não se sobrescrevem.
 */
export type Papel = 'coordenacao' | 'head';
export type Op =
  | { t: 'criar'; area: Area }
  | { t: 'excluir'; id: string }
  | { t: 'campo'; id: string; caminho: string[]; valor: unknown }
  | { t: 'acao'; dimensao: string; valor: string | null };

const PERFIL = ['nome', 'head', 'produtos', 'contexto', 'status', 'data'] as const;
const RESPOSTA = ['resposta', 'observacao', 'retomar'] as const;
const ITEM = ['existe', 'local', 'dono', 'atualizado', 'observacao'] as const;
const tem = (l: readonly { id: string }[], id: string) => l.some((x) => x.id === id);

/** O caminho existe no modelo? `ultimoPasso` fica de fora: é de cada navegador. */
export function caminhoValido(c: unknown): c is string[] {
  if (!Array.isArray(c) || !c.every((x) => typeof x === 'string')) return false;
  const [a, b, d] = c as string[];
  if (c.length === 1) return (PERFIL as readonly string[]).includes(a);
  if (c.length === 2) {
    return (a === 'avaliacoes' && tem(DIMENSOES, b)) || (a === 'raci' && b === 'papeis')
      || (a === 'sintese' && (b === 'boaPratica' || b === 'expectativas'));
  }
  if (c.length === 3) {
    return (a === 'respostas' && tem(PERGUNTAS, b) && (RESPOSTA as readonly string[]).includes(d))
      || (a === 'inventario' && tem(ARTEFATOS, b) && (ITEM as readonly string[]).includes(d))
      || (a === 'sintese' && b === 'dores' && ['0', '1', '2'].includes(d));
  }
  return c.length === 4 && a === 'raci' && b === 'celulas' && tem(ATIVIDADES_RACI, d) && /^p?[a-z0-9]{1,40}$/.test(c[3]);
}

/** O head preenche a entrevista; nome, data, notas e observações são da coordenação. */
export function podeEditar(papel: Papel, caminho: string[], valor: unknown): boolean {
  if (papel === 'coordenacao') return true;
  const [a, , c] = caminho;
  if (a === 'status') return valor === 'em-andamento' || valor === 'concluida';
  if (a === 'respostas') return c !== 'observacao';
  return ['head', 'produtos', 'contexto', 'raci', 'inventario', 'sintese'].includes(a);
}

/** Remove do produto o que o head não deve ver. */
export function visivelAoHead(a: Area): Area {
  return {
    ...a, avaliacoes: {},
    respostas: Object.fromEntries(Object.entries(a.respostas).map(([k, r]) => [k, { ...r, observacao: '' }])),
  };
}

export function gravarCampo(area: Area, caminho: string[], valor: unknown): Area {
  const copia = structuredClone(area) as unknown as Record<string, unknown>;
  let alvo = copia;
  for (const parte of caminho.slice(0, -1)) {
    if (!alvo[parte] || typeof alvo[parte] !== 'object') alvo[parte] = {};
    alvo = alvo[parte] as Record<string, unknown>;
  }
  alvo[caminho[caminho.length - 1]] = valor;
  return copia as unknown as Area;
}

function camposDiferentes(a: Area, b: Area): Op[] {
  const ops: Op[] = [];
  const comparar = (caminho: string[], antes: unknown, depois: unknown) => {
    if (JSON.stringify(antes) !== JSON.stringify(depois)) ops.push({ t: 'campo', id: b.id, caminho, valor: depois });
  };
  for (const k of PERFIL) comparar([k], a[k], b[k]);
  for (const { id } of PERGUNTAS) {
    const [x, y] = [a.respostas[id] ?? RESPOSTA_VAZIA, b.respostas[id] ?? RESPOSTA_VAZIA];
    if (x !== y) for (const k of RESPOSTA) comparar(['respostas', id, k], x[k], y[k]);
  }
  for (const { id } of ARTEFATOS) {
    const [x, y] = [a.inventario[id] ?? ITEM_VAZIO, b.inventario[id] ?? ITEM_VAZIO];
    if (x !== y) for (const k of ITEM) comparar(['inventario', id, k], x[k], y[k]);
  }
  for (const { id } of DIMENSOES) comparar(['avaliacoes', id], a.avaliacoes[id] ?? AVALIACAO_VAZIA, b.avaliacoes[id] ?? AVALIACAO_VAZIA);
  // Papéis antes das células: a leitura descarta células de papel inexistente.
  comparar(['raci', 'papeis'], a.raci.papeis, b.raci.papeis);
  for (const { id } of ATIVIDADES_RACI) {
    for (const p of b.raci.papeis) {
      comparar(['raci', 'celulas', id, p.id], a.raci.celulas[id]?.[p.id] ?? '', b.raci.celulas[id]?.[p.id] ?? '');
    }
  }
  [0, 1, 2].forEach((i) => comparar(['sintese', 'dores', String(i)], a.sintese.dores[i] ?? '', b.sintese.dores[i] ?? ''));
  comparar(['sintese', 'boaPratica'], a.sintese.boaPratica, b.sintese.boaPratica);
  comparar(['sintese', 'expectativas'], a.sintese.expectativas, b.sintese.expectativas);
  return ops;
}

/** O que mudou de `base` para `atual`. */
export function diferencas(base: Diagnostico, atual: Diagnostico): Op[] {
  if (base === atual) return [];
  const ops: Op[] = [];
  const antes = new Map(base.areas.map((a) => [a.id, a]));
  const depois = new Set(atual.areas.map((a) => a.id));
  for (const a of base.areas) if (!depois.has(a.id)) ops.push({ t: 'excluir', id: a.id });
  for (const a of atual.areas) {
    const b = antes.get(a.id);
    if (!b) ops.push({ t: 'criar', area: a });
    else if (b !== a) ops.push(...camposDiferentes(b, a));
  }
  for (const { id } of DIMENSOES) {
    if (base.acoes[id] !== atual.acoes[id]) ops.push({ t: 'acao', dimensao: id, valor: atual.acoes[id] ?? null });
  }
  return ops;
}

/** Reaplica alterações locais sobre um estado mais novo. Ignora produtos que já não existem. */
export function aplicar(d: Diagnostico, ops: Op[]): Diagnostico {
  if (!ops.length) return d;
  const areas = new Map(d.areas.map((a) => [a.id, a]));
  const mudadas = new Set<string>();
  const acoes = { ...d.acoes };
  for (const op of ops) {
    if (op.t === 'criar') { if (!areas.has(op.area.id)) areas.set(op.area.id, op.area); }
    else if (op.t === 'excluir') areas.delete(op.id);
    else if (op.t === 'acao') { if (op.valor === null) delete acoes[op.dimensao]; else acoes[op.dimensao] = op.valor; }
    else {
      const a = areas.get(op.id);
      if (a && caminhoValido(op.caminho)) { areas.set(op.id, gravarCampo(a, op.caminho, op.valor)); mudadas.add(op.id); }
    }
  }
  return { ...d, acoes, areas: [...areas.values()].map((a) => (mudadas.has(a.id) ? { ...lerArea(a, ''), nome: a.nome } : a)) };
}
