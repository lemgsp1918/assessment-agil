import type { SheetData } from 'write-excel-file/browser';
import { diaLocal, nomeStatus } from './componentes';
import { alertasRaci, media, notasDaArea, oportunidades, progresso, resumoDimensoes } from './logica';
import { ARTEFATOS, ATIVIDADES_RACI, DIMENSOES, PERGUNTAS } from './roteiro';
import type { Diagnostico } from './tipos';

type Valor = string | number | null | undefined;
const CORES = ['', '#84b9f3', '#519ced', '#2a78d6', '#1a5bb0', '#0f3f80'];
const LIMITE_CELULA = 32_000; // o Excel aceita até 32.767 caracteres

const cab = (v: string) => ({ value: v, fontWeight: 'bold' as const, backgroundColor: '#e8efff', wrap: true });
const cel = (v: Valor) => (v === null || v === undefined || v === '' ? null
  : typeof v === 'number' ? { value: Math.round(v * 100) / 100, alignVertical: 'top' as const }
    : { value: v.slice(0, LIMITE_CELULA), type: String, wrap: true, alignVertical: 'top' as const });
const tabela = (titulos: string[], linhas: Valor[][]): SheetData => [titulos.map(cab), ...linhas.map((l) => l.map(cel))];

export function montarPlanilhas(d: Diagnostico) {
  const nota = (n: number | null) => (n === null ? null
    : { value: n, align: 'center' as const, backgroundColor: CORES[n], textColor: n >= 3 ? '#ffffff' : '#0f1b3d' });
  const resumo = resumoDimensoes(d);
  const calor: SheetData = [
    ['Dimensão', ...d.areas.map((a) => a.nome), 'Média', 'Lacuna recorrente'].map(cab),
    ...resumo.map((r) => [cel(r.nome), ...d.areas.map((a) => nota(a.avaliacoes[r.id]?.nota ?? null)), cel(r.media), cel(r.recorrente ? 'Sim' : 'Não')]),
    [cab('Média do produto'), ...d.areas.map((a) => cel(media(notasDaArea(a)))), cel(media(d.areas.flatMap(notasDaArea))), null],
  ];
  const l = (...w: number[]) => w.map((width) => ({ width }));
  return [
    { sheet: 'Mapa de calor', data: calor, columns: l(34, ...d.areas.map(() => 14), 10, 18) },
    { sheet: 'Produtos', columns: l(22, 24, 34, 44, 16, 14, 14), data: tabela(['Produto', 'Head', 'Produtos', 'Contexto', 'Status', 'Data', '% respondido'],
      d.areas.map((a) => [a.nome, a.head, a.produtos, a.contexto, nomeStatus(a.status), a.data.split('-').reverse().join('/'), Math.round(progresso(a) * 100)])) },
    { sheet: 'Avaliações', columns: l(22, 32, 8, 14, 50, 50, 50), data: tabela(['Produto', 'Dimensão', 'Nota', 'Situação', 'Evidências', 'Justificativa', 'Revisões'],
      d.areas.flatMap((a) => DIMENSOES.map((x) => {
        const v = a.avaliacoes[x.id];
        return [a.nome, x.nome, v?.nota, !v?.nota ? 'Sem nota' : v.confirmada ? 'Confirmada' : 'A confirmar', v?.evidencias, v?.justificativa,
          v?.historico.map((h) => `${h.de} para ${h.para} em ${diaLocal(h.em)}: ${h.motivo}`).join('\n')];
      }))) },
    { sheet: 'Oportunidades', columns: l(32, 16, 10, 18, 40, 40, 60), data: tabela(['Dimensão', 'Tipo', 'Média', 'Produtos com lacuna', 'Quais', 'Referências', 'Ação'],
      oportunidades(d).map((o) => [o.nome, { replicar: 'Replicar', padronizar: 'Padronizar', nivelar: 'Nivelar' }[o.oportunidade!], o.media, o.baixas.length,
        o.baixas.map((a) => a.nome).join(', '), o.referencias.map((a) => a.nome).join(', '), o.acao])) },
    { sheet: 'Síntese', columns: l(22, 24, 36, 36, 36, 40, 50), data: tabela(['Produto', 'Head', 'Dor 1', 'Dor 2', 'Dor 3', 'Boa prática', 'Expectativas'],
      d.areas.map((a) => [a.nome, a.head, ...a.sintese.dores, a.sintese.boaPratica, a.sintese.expectativas])) },
    { sheet: 'Respostas', columns: l(22, 8, 60, 60, 40, 12), data: tabela(['Produto', 'Nº', 'Pergunta', 'Resposta', 'Observação', 'Retomar'],
      d.areas.flatMap((a) => PERGUNTAS.map((p) => {
        const r = a.respostas[p.id];
        return [a.nome, `${p.bloco}.${p.ordem}`, p.texto, r?.resposta, r?.observacao, r?.retomar ? 'Sim' : ''];
      }))) },
    { sheet: 'RACI', columns: l(22, 28, 60, 36), data: tabela(['Produto', 'Atividade', 'Papéis', 'Atenção'],
      d.areas.flatMap((a) => ATIVIDADES_RACI.map((t) => [a.nome, t.nome,
        a.raci.papeis.filter((p) => a.raci.celulas[t.id]?.[p.id]).map((p) => `${p.nome}: ${a.raci.celulas[t.id][p.id]}`).join('; '),
        alertasRaci(a).filter((x) => x.atividade === t.nome).map((x) => x.problema).join('; ')]))) },
    { sheet: 'Inventário', columns: l(22, 36, 10, 30, 22, 14, 40), data: tabela(['Produto', 'Artefato', 'Existe?', 'Ferramenta / local', 'Dono', 'Atualizado?', 'Observação'],
      d.areas.flatMap((a) => ARTEFATOS.map((t) => {
        const v = a.inventario[t.id];
        return [a.nome, t.nome, { '': '', sim: 'Sim', parcial: 'Parcial', nao: 'Não' }[v?.existe ?? ''], v?.local, v?.dono, { '': '', sim: 'Sim', nao: 'Não' }[v?.atualizado ?? ''], v?.observacao];
      }))) },
  ];
}

const nomeArquivo = (exemplo: boolean, ext: string) => {
  const h = new Date();
  const dia = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  return `diagnostico-product-ops${exemplo ? '-EXEMPLO' : ''}-${dia}.${ext}`;
};

export async function exportarExcel(d: Diagnostico, exemplo: boolean) {
  const { default: escrever } = await import('write-excel-file/browser');
  await escrever(montarPlanilhas(d)).toFile(nomeArquivo(exemplo, 'xlsx'));
}

export function exportarBackup(d: Diagnostico, exemplo: boolean) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo(exemplo, 'json');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
