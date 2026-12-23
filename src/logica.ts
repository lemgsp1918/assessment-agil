import { ACAO_SUGERIDA, ARTEFATOS, ATIVIDADES_RACI, BLOCOS, DIMENSOES, PERGUNTAS, PERGUNTA_RACI } from './roteiro';
import type { Area, Avaliacao, Diagnostico } from './tipos';

export const REGRAS = { notaLacuna: 2, notaReferencia: 4, minimoAreas: 3, proporcaoLacuna: 0.5, amplitudeDesigual: 2 };

/**
 * Nota sugerida pelos critérios: sobe um degrau a cada "sim" e para no primeiro "não".
 * Sem resposta antes de um "não", não há sugestão.
 */
export function sugerirNota(criterios: (boolean | null)[]): number | null {
  let nota = 1;
  for (const c of criterios) {
    if (c === null || c === undefined) return null;
    if (!c) return nota;
    nota++;
  }
  return nota;
}

/** O que falta para confirmar a nota. */
export function pendencias(a: Avaliacao): string[] {
  const f: string[] = [];
  if (a.nota === null) f.push('nota');
  if (!a.evidencias.trim()) f.push('evidências');
  if (!a.justificativa.trim()) f.push('justificativa');
  return f;
}

export const media = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
export const formatar = (v: number | null) => (v === null ? '–' : v.toFixed(1).replace('.', ','));
export const notaDe = (a: Area, dim: string) => a.avaliacoes[dim]?.nota ?? null;
export const notasDaArea = (a: Area) => DIMENSOES.map((d) => notaDe(a, d.id)).filter((n): n is number => n !== null);
export const confirmadas = (a: Area) => DIMENSOES.filter((d) => a.avaliacoes[d.id]?.confirmada).length;

const raciIniciada = (a: Area) => Object.values(a.raci.celulas).some((l) => Object.values(l).some(Boolean));

export function respondida(a: Area, id: string): boolean {
  if (a.respostas[id]?.resposta.trim()) return true;
  return id === PERGUNTA_RACI && raciIniciada(a);
}

export function progressoBloco(a: Area, numero: number) {
  const ps = BLOCOS.find((b) => b.numero === numero)?.perguntas ?? [];
  return {
    feitas: ps.filter((p) => respondida(a, p.id)).length,
    total: ps.length,
    retomar: ps.filter((p) => a.respostas[p.id]?.retomar).length,
  };
}

export const progresso = (a: Area) => PERGUNTAS.filter((p) => respondida(a, p.id)).length / PERGUNTAS.length;

/** Problemas de cada atividade da RACI que já tem algum papel marcado. */
export function alertasRaci(a: Area): { atividade: string; problema: string }[] {
  return ATIVIDADES_RACI.flatMap(({ id, nome }) => {
    const v = a.raci.papeis.map((p) => a.raci.celulas[id]?.[p.id] ?? '').filter(Boolean);
    if (!v.length) return [];
    const aprovadores = v.filter((x) => x === 'A' || x === 'A/R').length;
    const r: { atividade: string; problema: string }[] = [];
    if (aprovadores === 0) r.push({ atividade: nome, problema: 'sem aprovador (A)' });
    if (aprovadores > 1) r.push({ atividade: nome, problema: `${aprovadores} aprovadores (A)` });
    if (!v.some((x) => x === 'R' || x === 'A/R')) r.push({ atividade: nome, problema: 'sem responsável (R)' });
    return r;
  });
}

export type TipoOportunidade = 'replicar' | 'padronizar' | 'nivelar';
export interface ResumoDimensao {
  id: string;
  nome: string;
  notas: { area: Area; nota: number }[];
  media: number | null;
  baixas: Area[];
  referencias: Area[];
  recorrente: boolean;
  oportunidade: TipoOportunidade | null;
}

export function resumoDimensoes(d: Diagnostico): ResumoDimensao[] {
  return DIMENSOES.map(({ id, nome }) => {
    const notas = d.areas.flatMap((area) => {
      const nota = notaDe(area, id);
      return nota === null ? [] : [{ area, nota }];
    });
    const v = notas.map((n) => n.nota);
    const baixas = notas.filter((n) => n.nota <= REGRAS.notaLacuna).map((n) => n.area);
    const referencias = notas.filter((n) => n.nota >= REGRAS.notaReferencia).map((n) => n.area);
    const suficiente = v.length >= REGRAS.minimoAreas;
    const recorrente = suficiente && baixas.length / v.length >= REGRAS.proporcaoLacuna;
    const desigual = suficiente && baixas.length > 0 && referencias.length > 0
      && Math.max(...v) - Math.min(...v) >= REGRAS.amplitudeDesigual;
    const oportunidade: TipoOportunidade | null =
      recorrente ? (referencias.length ? 'replicar' : 'padronizar') : desigual ? 'nivelar' : null;
    return { id, nome, notas, media: media(v), baixas, referencias, recorrente, oportunidade };
  });
}

/** Oportunidades da mais disseminada para a menos; empate pela menor média. */
export function oportunidades(d: Diagnostico) {
  const parte = (r: ResumoDimensao) => r.baixas.length / r.notas.length;
  return resumoDimensoes(d)
    .filter((r) => r.oportunidade)
    .sort((a, b) => parte(b) - parte(a) || b.baixas.length - a.baixas.length || (a.media ?? 0) - (b.media ?? 0))
    .map((r) => ({ ...r, acao: d.acoes[r.id] ?? ACAO_SUGERIDA[r.id] ?? '' }));
}

/** Artefatos registrados como inexistentes ou parciais em ao menos um produto. */
export function lacunasArtefatos(d: Diagnostico) {
  return ARTEFATOS.map(({ id, nome }) => {
    const reg = d.areas.filter((a) => a.inventario[id]?.existe);
    return {
      id, nome, registradas: reg.length,
      ausentes: reg.filter((a) => a.inventario[id].existe === 'nao'),
      parciais: reg.filter((a) => a.inventario[id].existe === 'parcial'),
    };
  }).filter((x) => x.ausentes.length + x.parciais.length > 0)
    .sort((a, b) => b.ausentes.length - a.ausentes.length || b.parciais.length - a.parciais.length);
}
