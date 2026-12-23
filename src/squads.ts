import { ajustarSquads, novoId } from './modelo';
import { PAPEIS_SQUAD, type Area, type Diagnostico, type PapelSquad, type Pessoa, type Squad } from './tipos';

export const nomePapel = (id: PapelSquad) => PAPEIS_SQUAD.find((p) => p.id === id)!.nome;

export interface Vinculo { squad: Squad; area: Area; papeis: PapelSquad[] }

/** Squads de cada pessoa. Dois papéis na mesma squad contam como um vínculo só. */
export function vinculosPorPessoa(d: Diagnostico): Map<string, Vinculo[]> {
  const areas = new Map(d.areas.map((a) => [a.id, a]));
  const mapa = new Map<string, Vinculo[]>();
  for (const squad of d.squads) {
    const area = areas.get(squad.areaId);
    if (!area) continue;
    for (const { pessoaId, papel } of squad.integrantes) {
      const lista = mapa.get(pessoaId) ?? [];
      const v = lista.find((x) => x.squad.id === squad.id);
      if (v) v.papeis.push(papel); else lista.push({ squad, area, papeis: [papel] });
      mapa.set(pessoaId, lista);
    }
  }
  return mapa;
}

export const pessoasDaSquad = (s: Squad) => [...new Set(s.integrantes.map((i) => i.pessoaId))];
export const compartilhadosNaSquad = (s: Squad, vinculos: Map<string, Vinculo[]>) =>
  pessoasDaSquad(s).filter((id) => (vinculos.get(id)?.length ?? 0) > 1).length;

export interface Grupo { papel: PapelSquad; pessoas: Pessoa[] }

/** Níveis do organograma, de cima para baixo. Papéis e níveis vazios ficam de fora. */
export function niveis(s: Squad, pessoas: Pessoa[]): Grupo[][] {
  const porId = new Map(pessoas.map((p) => [p.id, p]));
  return [1, 2, 3].map((nivel) => PAPEIS_SQUAD.filter((p) => p.nivel === nivel).map((p): Grupo => ({
    papel: p.id, pessoas: s.integrantes.filter((i) => i.papel === p.id).flatMap((i) => porId.get(i.pessoaId) ?? []),
  })).filter((g) => g.pessoas.length)).filter((n) => n.length);
}

/** Distribui os grupos em linhas de tamanho parecido, sem passar de `colunas`. */
export function emLinhas<T>(itens: T[], colunas: number): T[][] {
  const porLinha = Math.ceil(itens.length / Math.ceil(itens.length / Math.max(1, colunas)));
  return Array.from({ length: Math.ceil(itens.length / porLinha) }, (_, i) => itens.slice(i * porLinha, (i + 1) * porLinha));
}

export const mesmoNome = (a: string, b: string) => {
  const limpo = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
  return !!limpo(a) && limpo(a) === limpo(b);
};

/**
 * Traz as squads de um backup. `destino` liga o produto do arquivo ao produto que o recebeu.
 * As squads atuais só são trocadas quando o arquivo traz squads: backups antigos não têm nenhuma.
 */
export function importarSquads(d: Diagnostico, backup: Diagnostico, destino: Record<string, string>): Diagnostico {
  const vindas = backup.squads.filter((s) => destino[s.areaId]);
  const trocadas = new Set(vindas.map((s) => destino[s.areaId]));
  const conhecidas = new Set(d.pessoas.map((p) => p.id));
  return ajustarSquads({
    ...d,
    squads: [...d.squads.filter((s) => !trocadas.has(s.areaId)), ...vindas.map((s) => ({ ...s, id: novoId(), areaId: destino[s.areaId] }))],
    pessoas: [...d.pessoas, ...backup.pessoas.filter((p) => !conhecidas.has(p.id))],
  });
}
