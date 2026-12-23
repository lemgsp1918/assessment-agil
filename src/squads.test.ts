import { describe, expect, it } from 'vitest';
import { diagnosticoExemplo } from './exemplo';
import { lerDiagnostico, novoDiagnostico } from './modelo';
import { compartilhadosNaSquad, emLinhas, importarSquads, mesmoNome, niveis, vinculosPorPessoa } from './squads';
import { aplicar, diferencas } from './sync';
import type { Diagnostico, Integrante } from './tipos';

function base(...squads: [number, Integrante[]][]): Diagnostico {
  const d = novoDiagnostico();
  d.pessoas = [{ id: 'a', nome: 'Ana' }, { id: 'b', nome: 'Ana' }];
  d.squads = squads.map(([area, integrantes], i) => ({ id: `s${i}`, areaId: d.areas[area].id, nome: `S${i}`, descricao: '', integrantes }));
  return d;
}

describe('recursos compartilhados', () => {
  it('conta squads distintas, em qualquer produto, pelo identificador', () => {
    const d = base([0, [{ pessoaId: 'a', papel: 'pm' }, { pessoaId: 'a', papel: 'po' }]], [1, [{ pessoaId: 'b', papel: 'qa' }]]);
    expect(compartilhadosNaSquad(d.squads[0], vinculosPorPessoa(d))).toBe(0); // dois papéis na mesma squad e um homônimo
    d.squads[1].integrantes.push({ pessoaId: 'a', papel: 'qa' });
    const v = vinculosPorPessoa(d);
    expect(v.get('a')!.map((x) => [x.squad.nome, x.area.nome, x.papeis])).toEqual([['S0', 'Produto 1', ['pm', 'po']], ['S1', 'Produto 2', ['qa']]]);
    expect(d.squads.map((s) => compartilhadosNaSquad(s, v))).toEqual([1, 1]);
  });
});

describe('organograma', () => {
  it('ordena os níveis e omite papéis vazios', () => {
    const d = diagnosticoExemplo();
    expect(niveis(d.squads[1], d.pessoas).map((n) => n.map((g) => g.papel))).toEqual([['head'], ['po'], ['abap-dev', 'qa']]);
    expect(niveis(d.squads[0], d.pessoas).map((n) => n.length)).toEqual([1, 3, 7]);
  });
  it('põe o Tech Lead na gestão, ao lado de PO e SM', () => {
    const d = base([0, (['backend', 'tech-lead', 'sm', 'po', 'head'] as const).map((papel) => ({ pessoaId: 'a', papel }))]);
    expect(niveis(d.squads[0], d.pessoas).map((n) => n.map((g) => g.papel))).toEqual([['head'], ['po', 'sm', 'tech-lead'], ['backend']]);
  });
  it('divide em linhas equilibradas', () => {
    expect(emLinhas([1, 2, 3, 4, 5, 6, 7], 5)).toEqual([[1, 2, 3, 4], [5, 6, 7]]);
    expect(emLinhas([1, 2], 5)).toEqual([[1, 2]]);
    expect(emLinhas([1, 2], 1)).toEqual([[1], [2]]);
  });
  it('reconhece nomes iguais apesar de acento e espaços', () => {
    expect(mesmoNome(' José  Reis', 'jose reis')).toBe(true);
    expect(mesmoNome('', ' ')).toBe(false);
  });
});

describe('dados', () => {
  it('lê backups antigos, sem squads, e descarta vínculos inválidos', () => {
    const antigo = lerDiagnostico({ versao: 1, areas: [{ id: 'x', nome: 'X' }] });
    expect([antigo.squads, antigo.pessoas]).toEqual([[], []]);
    const d = lerDiagnostico({
      versao: 1, areas: [{ id: 'x', nome: 'X' }], pessoas: [{ id: 'a', nome: 'Ana' }, { id: 'solta', nome: 'Z' }],
      squads: [{ id: 's', areaId: 'x', nome: 'S', integrantes: [{ pessoaId: 'a', papel: 'qa' }, { pessoaId: 'a', papel: 'qa' }, { pessoaId: 'a', papel: 'rei' }, { pessoaId: 'n', papel: 'qa' }] },
        { id: 't', areaId: 'nao-existe', nome: 'T' }],
    });
    expect(d.squads).toEqual([{ id: 's', areaId: 'x', nome: 'S', descricao: '', integrantes: [{ pessoaId: 'a', papel: 'qa' }] }]);
    expect(d.pessoas).toEqual([{ id: 'a', nome: 'Ana' }]);
  });
  it('sincroniza campos diferentes da mesma squad sem se sobrescrever', () => {
    const d = base([0, [{ pessoaId: 'a', papel: 'pm' }]]);
    const meu = { ...d, squads: [{ ...d.squads[0], descricao: 'nova' }] };
    const outro = { ...d, squads: [{ ...d.squads[0], integrantes: [{ pessoaId: 'b', papel: 'qa' as const }] }] };
    const r = aplicar(outro, diferencas(d, meu));
    expect(r.squads[0]).toMatchObject({ descricao: 'nova', integrantes: [{ pessoaId: 'b', papel: 'qa' }] });
  });
  it('importa squads para o destino e mantém as atuais quando o arquivo não traz nenhuma', () => {
    const d = base([0, [{ pessoaId: 'a', papel: 'pm' }]], [1, [{ pessoaId: 'b', papel: 'qa' }]]);
    const x = diagnosticoExemplo();
    const r = importarSquads(d, x, { 'exemplo-1': d.areas[0].id, 'exemplo-3': d.areas[1].id });
    expect(r.squads.map((s) => s.nome)).toEqual(['S1', 'Squad Faturamento', 'Squad Integrações']);
    expect(r.squads.slice(1).every((s) => s.areaId === d.areas[0].id)).toBe(true);
    expect(r.pessoas.some((p) => p.id === 'a')).toBe(false);
  });
});
