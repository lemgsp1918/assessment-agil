import { ARTEFATOS, ATIVIDADES_RACI, DIMENSOES, PAPEIS_PADRAO, PERGUNTAS } from './roteiro';
import {
  PAPEIS_SQUAD, STATUS, VALORES_RACI, type Area, type Avaliacao, type Diagnostico, type Integrante, type ItemInventario, type Pessoa,
  type Resposta, type Squad, type ValorRaci,
} from './tipos';

export const RESPOSTA_VAZIA: Resposta = { resposta: '', observacao: '', retomar: false };
export const ITEM_VAZIO: ItemInventario = { existe: '', local: '', dono: '', atualizado: '', observacao: '' };
export const AVALIACAO_VAZIA: Avaliacao = {
  criterios: [null, null, null, null], nota: null, evidencias: '', justificativa: '', confirmada: false, historico: [],
};

export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function novaArea(nome: string): Area {
  return {
    id: novoId(), nome, head: '', produtos: '', contexto: '', status: 'a-agendar', data: '', ultimoPasso: '1',
    respostas: {}, inventario: {}, avaliacoes: {},
    raci: { papeis: PAPEIS_PADRAO.map((n, i) => ({ id: `p${i + 1}`, nome: n })), celulas: {} },
    sintese: { dores: ['', '', ''], boaPratica: '', expectativas: '' },
  };
}

export const novoDiagnostico = (): Diagnostico => ({
  versao: 1, acoes: {}, squads: [], pessoas: [], areas: Array.from({ length: 8 }, (_, i) => novaArea(`Produto ${i + 1}`)),
});

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const txt = (v: unknown): string => (typeof v === 'string' ? v : '');
const um = <T extends string>(v: unknown, ops: readonly T[], padrao: T): T => (ops.includes(v as T) ? (v as T) : padrao);
const ehNota = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5;

/** Lê um produto de origem externa, aceitando só o formato conhecido. */
export function lerArea(x: unknown, nomePadrao = 'Produto'): Area {
  const a = obj(x);
  const base = novaArea(txt(a.nome) || nomePadrao);
  if (txt(a.id)) base.id = txt(a.id);
  const respostas: Area['respostas'] = {};
  for (const { id } of PERGUNTAS) {
    const r = obj(a.respostas)[id];
    if (r) respostas[id] = { resposta: txt(obj(r).resposta), observacao: txt(obj(r).observacao), retomar: obj(r).retomar === true };
  }
  const inventario: Area['inventario'] = {};
  for (const { id } of ARTEFATOS) {
    const r = obj(a.inventario)[id];
    if (r) {
      const o = obj(r);
      inventario[id] = {
        existe: um(o.existe, ['', 'sim', 'parcial', 'nao'] as const, ''), local: txt(o.local), dono: txt(o.dono),
        atualizado: um(o.atualizado, ['', 'sim', 'nao'] as const, ''), observacao: txt(o.observacao),
      };
    }
  }
  const avaliacoes: Area['avaliacoes'] = {};
  for (const { id } of DIMENSOES) {
    const r = obj(a.avaliacoes)[id];
    if (r) {
      const o = obj(r);
      const c = lista(o.criterios);
      const nota = ehNota(o.nota) ? o.nota : null;
      avaliacoes[id] = {
        criterios: [0, 1, 2, 3].map((k) => (typeof c[k] === 'boolean' ? (c[k] as boolean) : null)),
        nota, evidencias: txt(o.evidencias), justificativa: txt(o.justificativa),
        confirmada: o.confirmada === true && nota !== null,
        historico: lista(o.historico).map(obj).flatMap((h) =>
          ehNota(h.de) && ehNota(h.para) ? [{ de: h.de, para: h.para, motivo: txt(h.motivo), em: txt(h.em) }] : []),
      };
    }
  }
  const raci = obj(a.raci);
  const papeis = lista(raci.papeis).map(obj).filter((p) => txt(p.id)).map((p) => ({ id: txt(p.id), nome: txt(p.nome) }));
  const celulas: Area['raci']['celulas'] = {};
  for (const { id } of ATIVIDADES_RACI) {
    const linha = obj(obj(raci.celulas)[id]);
    const l: Record<string, ValorRaci> = {};
    for (const p of papeis) l[p.id] = um(linha[p.id], VALORES_RACI, '');
    celulas[id] = l;
  }
  const s = obj(a.sintese);
  return {
    ...base, head: txt(a.head), produtos: txt(a.produtos), contexto: txt(a.contexto), data: txt(a.data),
    status: um(a.status, STATUS.map((z) => z.id), 'a-agendar'),
    ultimoPasso: um(a.ultimoPasso, ['1', '2', '3', '4', '5', '6', 'sintese'] as const, '1'),
    respostas, inventario, avaliacoes,
    raci: papeis.length ? { papeis, celulas } : base.raci,
    sintese: { dores: [0, 1, 2].map((k) => txt(lista(s.dores)[k])), boaPratica: txt(s.boaPratica), expectativas: txt(s.expectativas) },
  };
}

export const LIMITE_NOME = 200;
export const LIMITE_DESCRICAO = 5_000;
export const LIMITE_INTEGRANTES = 200;

export function lerPessoa(x: unknown): Pessoa {
  const p = obj(x);
  return { id: txt(p.id), nome: txt(p.nome).trim().slice(0, LIMITE_NOME) };
}

/** Descarta papéis desconhecidos e vínculos repetidos (mesma pessoa no mesmo papel). */
export function lerIntegrantes(x: unknown): Integrante[] {
  const vistos = new Set<string>();
  return lista(x).map(obj).flatMap((i) => {
    const papel = PAPEIS_SQUAD.find((p) => p.id === i.papel)?.id;
    const pessoaId = txt(i.pessoaId);
    const chave = `${pessoaId} ${papel}`;
    if (!papel || !pessoaId || vistos.has(chave)) return [];
    vistos.add(chave);
    return [{ pessoaId, papel }];
  });
}

export function lerSquad(x: unknown): Squad {
  const s = obj(x);
  return {
    id: txt(s.id), areaId: txt(s.areaId), nome: txt(s.nome).trim().slice(0, LIMITE_NOME), descricao: txt(s.descricao).slice(0, LIMITE_DESCRICAO),
    integrantes: lerIntegrantes(s.integrantes),
  };
}

/** Mantém os vínculos coerentes: sem squad de produto excluído, vínculo sem pessoa ou pessoa sem squad. */
export function ajustarSquads(d: Diagnostico): Diagnostico {
  const areas = new Set(d.areas.map((a) => a.id));
  const existe = new Set(d.pessoas.map((p) => p.id));
  const squads = d.squads.filter((s) => areas.has(s.areaId))
    .map((s) => (s.integrantes.every((i) => existe.has(i.pessoaId)) ? s : { ...s, integrantes: s.integrantes.filter((i) => existe.has(i.pessoaId)) }));
  const usadas = new Set(squads.flatMap((s) => s.integrantes.map((i) => i.pessoaId)));
  return { ...d, squads, pessoas: d.pessoas.filter((p) => usadas.has(p.id)) };
}

const semRepetir = <T extends { id: string }>(l: T[]) => [...new Map(l.map((x) => [x.id, x])).values()];

/**
 * Lê dados salvos ou importados.
 * Lança erro quando o arquivo não é um diagnóstico.
 */
export function lerDiagnostico(bruto: unknown): Diagnostico {
  const d = obj(bruto);
  if (d.versao !== 1 || !Array.isArray(d.areas)) throw new Error('O arquivo não é um backup deste diagnóstico.');
  const ids = new Set<string>();
  const areas = d.areas.map((x, i): Area => {
    const a = lerArea(x, `Produto ${i + 1}`);
    if (ids.has(a.id)) a.id = novoId();
    ids.add(a.id);
    return a;
  });
  const acoes: Record<string, string> = {};
  for (const { id } of DIMENSOES) if (typeof obj(d.acoes)[id] === 'string') acoes[id] = txt(obj(d.acoes)[id]);
  return ajustarSquads({
    versao: 1, areas, acoes,
    squads: semRepetir(lista(d.squads).map(lerSquad).filter((s) => s.id && s.nome)),
    pessoas: semRepetir(lista(d.pessoas).map(lerPessoa).filter((p) => p.id && p.nome)),
  });
}
