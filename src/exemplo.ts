import { ARTEFATOS, ATIVIDADES_RACI, DIMENSOES, PERGUNTAS } from './roteiro';
import { AVALIACAO_VAZIA, ITEM_VAZIO, novaArea } from './modelo';
import type { Diagnostico, PapelSquad, Pessoa, Squad, ValorRaci } from './tipos';

/** Squads fictícias, com pessoas que atuam em mais de uma squad e em mais de um produto. */
function squadsExemplo(): { squads: Squad[]; pessoas: Pessoa[] } {
  const equipe: [string, string, string, [string, PapelSquad][]][] = [
    ['exemplo-1', 'Squad Faturamento', 'Evoluir a emissão e a conferência de documentos fiscais.', [
      ['Maria Oliveira', 'head'], ['João Silva', 'pm'], ['Ana Souza', 'po'], ['Pedro Lima', 'sm'], ['Lucas Melo', 'consultor-funcional'],
      ['Carlos Reis', 'abap-dev'], ['Lia Prado', 'abap-dev'], ['André Luz', 'arquiteto'], ['Julia Alves', 'qa'], ['Bia Costa', 'ux'],
      ['Rui Dias', 'analista-suporte'], ['Célia Nunes', 'pessoa-chave']]],
    ['exemplo-1', 'Squad Integrações', 'Conectar o produto aos sistemas dos clientes.', [
      ['Maria Oliveira', 'head'], ['Ana Souza', 'po'], ['Carlos Reis', 'abap-dev'], ['Davi Rocha', 'qa']]],
    ['exemplo-2', 'Squad Portal', '', [['Nina Farias', 'head'], ['Otto Ramos', 'pm'], ['Carlos Reis', 'arquiteto'], ['Bia Costa', 'ux']]],
  ];
  const nomes = [...new Set(equipe.flatMap(([, , , l]) => l.map(([n]) => n)))];
  return {
    pessoas: nomes.map((nome, i) => ({ id: `exemplo-pessoa-${i + 1}`, nome })),
    squads: equipe.map(([areaId, nome, descricao, l], i) => ({
      id: `exemplo-squad-${i + 1}`, areaId, nome, descricao,
      integrantes: l.map(([n, papel]) => ({ pessoaId: `exemplo-pessoa-${nomes.indexOf(n) + 1}`, papel })),
    })),
  };
}

/** Dados fictícios para conhecer a ferramenta. Nunca se misturam com os reais. */
export function diagnosticoExemplo(): Diagnostico {
  const notas = [
    [3, 2, 1, 3, 3, 2, 4, 3, 3, 2, 2, 3],
    [2, 2, 1, 2, 3, 2, 3, 2, 3, 2, 1, 2],
    [4, 3, 2, 4, 4, 3, 3, 3, 4, 3, 3, 4],
    [2, 1, 1, 2, 2, 1, 3, 2, 2, 1, 1, 2],
    [3, 2, 2, 3, 4, 2, 4, 2, 3, 2, 2, 3],
    [2, 2, 1, 2, 3, 2, 2, 1, 3, 2, 2, 2],
  ];
  const dores = [
    ['Demandas chegam por muitos canais', 'Relatórios montados à mão', 'Homologação atrasa as entregas'],
    ['Prioridade muda toda semana', 'Dependência de uma pessoa-chave', 'Pouca visibilidade do roadmap'],
    ['Falta de dados de uso', 'Retrabalho na especificação', 'Comunicação tardia de releases'],
    ['Customizações consomem o time', 'Documentação desatualizada', 'Papéis de PM e PO se confundem'],
    ['Discovery quase não acontece', 'Dependência de outras áreas', 'Relatórios montados à mão'],
    ['Incidentes interrompem a evolução', 'Decisões sem registro', 'Sem dono claro por produto'],
  ];
  const areas = Array.from({ length: 8 }, (_, i) => {
    const a = novaArea(`Exemplo ${i + 1}`);
    a.id = `exemplo-${i + 1}`;
    a.head = `Head fictício ${i + 1}`;
    a.produtos = `Produto ${i + 1}A, Produto ${i + 1}B`;
    a.status = i < 5 ? 'concluida' : i === 5 ? 'em-andamento' : i === 6 ? 'agendada' : 'a-agendar';
    if (i > 6) return a;
    a.data = `2026-01-${String(12 + i).padStart(2, '0')}`;
    if (i > 5) return a;
    const limite = i < 5 ? PERGUNTAS.length : 34;
    PERGUNTAS.slice(0, limite).forEach((p) => {
      a.respostas[p.id] = { resposta: 'Resposta fictícia para demonstração.', observacao: '', retomar: i === 5 && p.id === 'b3q4' };
    });
    a.ultimoPasso = i < 5 ? 'sintese' : '4';
    ARTEFATOS.forEach((t, k) => {
      const v = (i * 5 + k * 3) % 7;
      a.inventario[t.id] = {
        ...ITEM_VAZIO, existe: v < 3 ? 'nao' : v < 5 ? 'parcial' : 'sim',
        local: v < 3 ? '' : 'Azure DevOps', dono: v === 6 ? 'PO' : '', atualizado: v < 3 ? '' : v === 6 ? 'sim' : 'nao',
      };
    });
    ATIVIDADES_RACI.forEach((t, k) => {
      const l: Record<string, ValorRaci> = { p1: (i + k) % 3 ? 'A' : 'C', p3: 'R', p4: 'C', p9: 'I' };
      if ((i + k) % 5 === 0) l.p2 = 'A';
      a.raci.celulas[t.id] = l;
    });
    DIMENSOES.forEach((d, k) => {
      const nota = notas[i][k];
      a.avaliacoes[d.id] = {
        ...AVALIACAO_VAZIA, nota, criterios: [0, 1, 2, 3].map((c) => c < nota - 1),
        evidencias: 'Evidência fictícia.', justificativa: 'Justificativa fictícia.', confirmada: i < 5, historico: [],
      };
    });
    a.sintese = {
      dores: dores[i],
      boaPratica: ['Triagem diária de incidentes', 'Refinamento com consultores funcionais', 'Roadmap trimestral publicado', 'Base de erros conhecidos', 'DoD escrito e revisado', ''][i],
      expectativas: i < 5 ? 'Apoio para padronizar sem criar burocracia.' : '',
    };
    return a;
  });
  return { versao: 1, areas, acoes: {}, ...squadsExemplo() };
}
