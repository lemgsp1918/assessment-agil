import { describe, expect, it } from 'vitest';
import { diagnosticoExemplo } from './exemplo';
import { alertasRaci, oportunidades, pendencias, progresso, resumoDimensoes, sugerirNota } from './logica';
import { AVALIACAO_VAZIA, lerDiagnostico, novoDiagnostico } from './modelo';
import { APOIO, ARTEFATOS, ATIVIDADES_RACI, BLOCOS, DIMENSOES, ACAO_SUGERIDA, PERGUNTAS } from './roteiro';

function comNotas(notas: (number | null)[]) {
  const d = novoDiagnostico();
  notas.forEach((nota, i) => { d.areas[i].avaliacoes.discovery = { ...AVALIACAO_VAZIA, nota }; });
  return { d, r: resumoDimensoes(d).find((x) => x.id === 'discovery')! };
}

describe('roteiro', () => {
  it('mantém a estrutura do documento', () => {
    expect(BLOCOS.map((b) => b.perguntas.length)).toEqual([7, 15, 11, 7, 7, 10]);
    expect(DIMENSOES).toHaveLength(12);
    expect(ARTEFATOS).toHaveLength(13);
    expect(ATIVIDADES_RACI).toHaveLength(6);
  });
  it('o apoio só referencia itens existentes e cobre todas as dimensões', () => {
    const ps = new Set(PERGUNTAS.map((p) => p.id));
    const as = new Set(ARTEFATOS.map((a) => a.id));
    for (const { id } of DIMENSOES) {
      expect(APOIO[id].perguntas.every((p) => ps.has(p))).toBe(true);
      expect(APOIO[id].artefatos.every((a) => as.has(a))).toBe(true);
      expect(ACAO_SUGERIDA[id]).toBeTruthy();
    }
  });
});

describe('nota sugerida', () => {
  it.each([
    [[null, null, null, null], null],
    [[false, null, null, null], 1],
    [[true, false, null, null], 2],
    [[true, null, false, null], null],
    [[true, true, false, true], 3],
    [[true, true, true, true], 5],
  ])('%j → %s', (c, n) => expect(sugerirNota(c)).toBe(n));
  it('confirmar exige nota, evidências e justificativa', () => {
    expect(pendencias(AVALIACAO_VAZIA)).toEqual(['nota', 'evidências', 'justificativa']);
    expect(pendencias({ ...AVALIACAO_VAZIA, nota: 2, evidencias: 'x', justificativa: ' ' })).toEqual(['justificativa']);
  });
});

describe('consolidação', () => {
  it('ignora áreas sem nota na média', () => expect(comNotas([2, 4, null]).r.media).toBe(3));
  it('não declara lacuna recorrente com menos de 3 áreas', () => expect(comNotas([1, 1]).r.recorrente).toBe(false));
  it('metade das áreas com nota até 2 é lacuna recorrente', () => {
    expect(comNotas([1, 2, 3, 3]).r.oportunidade).toBe('padronizar');
    expect(comNotas([2, 3, 3]).r.oportunidade).toBeNull();
  });
  it('sugere replicar quando há referência e nivelar quando a diferença é isolada', () => {
    expect(comNotas([1, 2, 4]).r.oportunidade).toBe('replicar');
    expect(comNotas([2, 3, 4]).r.oportunidade).toBe('nivelar');
  });
  it('ordena pela proporção de áreas com lacuna', () => {
    const o = oportunidades(diagnosticoExemplo());
    expect(o[0].id).toBe('discovery');
  });
});

describe('RACI', () => {
  it('aponta falta e excesso de aprovador', () => {
    const a = novoDiagnostico().areas[0];
    expect(alertasRaci(a)).toEqual([]);
    a.raci.celulas.priorizar = { p1: 'A', p2: 'A/R' };
    a.raci.celulas.roadmap = { p1: 'C' };
    expect(alertasRaci(a).map((x) => x.problema)).toEqual(['2 aprovadores (A)', 'sem aprovador (A)', 'sem responsável (R)']);
    a.raci.celulas = { priorizar: { p1: 'A/R' } };
    expect(alertasRaci(a)).toEqual([]);
    expect(progresso(a)).toBeCloseTo(1 / 57);
  });
});

describe('backup', () => {
  it('sobrevive a exportar e importar', () => {
    const d = diagnosticoExemplo();
    const volta = lerDiagnostico(JSON.parse(JSON.stringify(d)));
    expect(resumoDimensoes(volta).map((r) => r.media)).toEqual(resumoDimensoes(d).map((r) => r.media));
    expect(lerDiagnostico(JSON.parse(JSON.stringify(volta)))).toEqual(volta);
  });
  it('recusa outros arquivos e descarta valores inválidos', () => {
    expect(() => lerDiagnostico({ foo: 1 })).toThrow();
    expect(() => lerDiagnostico(null)).toThrow();
    const d = lerDiagnostico({ versao: 1, areas: [{ nome: 'X', status: 'zzz', avaliacoes: { discovery: { nota: 9, confirmada: true } } }] });
    expect(d.areas[0].status).toBe('a-agendar');
    expect(d.areas[0].avaliacoes.discovery).toMatchObject({ nota: null, confirmada: false });
  });
});
