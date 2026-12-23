// Conteúdo do documento "Diagnóstico Product Operations — roteiro de entrevistas com os heads".
// Perguntas e dimensões são literais: mudanças de texto pertencem ao roteiro, não ao código.
// Sugestões de melhoria ficam em docs/SUGESTOES.md.

export interface Pergunta { id: string; texto: string; grupo?: string }
export interface Bloco { numero: number; titulo: string; perguntas: Pergunta[] }

export const BLOCOS: Bloco[] = [
  {
    "numero": 1,
    "titulo": "Contexto e portfólio da área",
    "perguntas": [
      {
        "id": "b1q1",
        "texto": "Quais produtos a área possui hoje? Para cada um: estágio (novo, crescimento, maduro, legado), modelo (SaaS, add-on SAP, on-premise, serviço) e número aproximado de clientes."
      },
      {
        "id": "b1q2",
        "texto": "Qual é a visão ou missão da área para os próximos 12 a 24 meses? Ela está escrita em algum lugar?"
      },
      {
        "id": "b1q3",
        "texto": "Quantas pessoas compõem a área e como estão distribuídas (produto, funcional, desenvolvimento, QA, suporte, UX)? Quem é alocado só para um produto e quem é compartilhado?"
      },
      {
        "id": "b1q4",
        "texto": "Como a área se organiza: squads por produto, por módulo, por cliente, por tipo de demanda (evolução x sustentação)?"
      },
      {
        "id": "b1q5",
        "texto": "Qual a proporção do esforço hoje entre evolução de produto, sustentação/incidentes, demandas legais/regulatórias e customizações de cliente?"
      },
      {
        "id": "b1q6",
        "texto": "Quem são os principais stakeholders internos (comercial, pré-venda, CS, implantação, suporte) e externos (clientes-chave, parceiros, SAP)?"
      },
      {
        "id": "b1q7",
        "texto": "Como a área gera receita e como o resultado dela é medido pela empresa hoje?"
      }
    ]
  },
  {
    "numero": 2,
    "titulo": "Processos e fluxos",
    "perguntas": [
      {
        "id": "b2q1",
        "texto": "Por onde chegam as demandas (cliente, comercial, suporte, legislação, SAP, iniciativa interna)? Existe um canal único ou cada uma entra por um caminho?",
        "grupo": "Entrada de demandas e descoberta"
      },
      {
        "id": "b2q2",
        "texto": "Como uma demanda é registrada, qualificada e priorizada? Quem decide o que entra e com base em quê (valor, receita, urgência legal, esforço)?",
        "grupo": "Entrada de demandas e descoberta"
      },
      {
        "id": "b2q3",
        "texto": "Existe alguma etapa de descoberta antes de desenvolver (entrevista com cliente, protótipo, validação de problema)? Ou a demanda já chega como solução definida?",
        "grupo": "Entrada de demandas e descoberta"
      },
      {
        "id": "b2q4",
        "texto": "Como são tratadas as demandas legais e regulatórias, que têm prazo fixo?",
        "grupo": "Entrada de demandas e descoberta"
      },
      {
        "id": "b2q5",
        "texto": "Existe roadmap do produto? Qual horizonte (trimestre, semestre, ano) e com que frequência é revisado?",
        "grupo": "Planejamento e roadmap"
      },
      {
        "id": "b2q6",
        "texto": "Como o roadmap é comunicado para comercial, CS e clientes?",
        "grupo": "Planejamento e roadmap"
      },
      {
        "id": "b2q7",
        "texto": "Qual a cadência de planejamento (sprints, PI planning, ondas, releases fixas)?",
        "grupo": "Planejamento e roadmap"
      },
      {
        "id": "b2q8",
        "texto": "Descreva o fluxo de uma demanda do refinamento até a produção. Quais são as etapas e os estados?",
        "grupo": "Construção e entrega"
      },
      {
        "id": "b2q9",
        "texto": "Existe uma Definição de Pronto (DoR/DoD) acordada? Está escrita?",
        "grupo": "Construção e entrega"
      },
      {
        "id": "b2q10",
        "texto": "Como funciona a homologação e o teste (QA dedicado, funcional testa, cliente valida)?",
        "grupo": "Construção e entrega"
      },
      {
        "id": "b2q11",
        "texto": "Como é feito o versionamento e a liberação (transportes, pacotes, notas de release)? Com que frequência?",
        "grupo": "Construção e entrega"
      },
      {
        "id": "b2q12",
        "texto": "Como uma nova funcionalidade é lançada: quem avisa clientes, quem treina suporte e implantação, existe documentação?",
        "grupo": "Lançamento e sustentação"
      },
      {
        "id": "b2q13",
        "texto": "Como funciona o fluxo de incidentes e erros: níveis de atendimento, SLA, quem triagem, como volta para o backlog?",
        "grupo": "Lançamento e sustentação"
      },
      {
        "id": "b2q14",
        "texto": "Como a área separa e equilibra capacidade entre sustentação e evolução?",
        "grupo": "Lançamento e sustentação"
      },
      {
        "id": "b2q15",
        "texto": "Existe algum processo de descontinuação ou revisão de funcionalidades pouco usadas?",
        "grupo": "Lançamento e sustentação"
      }
    ]
  },
  {
    "numero": 3,
    "titulo": "Papéis e responsabilidades",
    "perguntas": [
      {
        "id": "b3q1",
        "texto": "Quais papéis existem na área (Head, PM, PO, consultor funcional, ABAP/dev, arquiteto, QA, UX, analista de suporte)? Os nomes dos cargos batem com o que as pessoas fazem de fato?"
      },
      {
        "id": "b3q2",
        "texto": "Quem é o “dono” de cada produto? Essa pessoa decide prioridade, escopo e roadmap, ou só organiza o backlog?"
      },
      {
        "id": "b3q3",
        "texto": "Qual a diferença, na prática, entre PM e PO na área? E entre PO e consultor funcional?"
      },
      {
        "id": "b3q4",
        "texto": "Quem escreve as histórias e especificações funcionais? Quem aprova?"
      },
      {
        "id": "b3q5",
        "texto": "Quem fala com o cliente sobre o produto (roadmap, feedback, priorização)? É sempre a mesma pessoa?"
      },
      {
        "id": "b3q6",
        "texto": "Em quais decisões o head precisa estar envolvido hoje? O que poderia ser delegado?"
      },
      {
        "id": "b3q7",
        "texto": "Há papéis que ninguém exerce (ex.: análise de dados de uso, documentação, gestão de release, discovery)?"
      },
      {
        "id": "b3q8",
        "texto": "Há atividades feitas por várias pessoas sem dono claro?"
      },
      {
        "id": "b3q9",
        "texto": "Como é a interface com áreas externas (comercial, implantação, suporte N1, CS): existem acordos escritos ou é na base do relacionamento?"
      },
      {
        "id": "b3q10",
        "texto": "Como são definidos metas, avaliação e desenvolvimento das pessoas de produto? Existe trilha de carreira para PO/PM?"
      },
      {
        "id": "b3q11",
        "texto": "Montar com o head uma matriz RACI rápida para 6 atividades: priorizar backlog, definir roadmap, escrever especificação, aprovar entrega, comunicar release, tratar incidente crítico."
      }
    ]
  },
  {
    "numero": 4,
    "titulo": "Ferramentas e artefatos",
    "perguntas": [
      {
        "id": "b4q1",
        "texto": "Quais ferramentas a área usa para backlog e gestão do trabalho (Azure DevOps, Jira, planilhas, Planner)? Existe um padrão de tipos de item (épico, feature, PBI, bug, task) e de estados?"
      },
      {
        "id": "b4q2",
        "texto": "Onde ficam documentação funcional, técnica e de usuário (Wiki, SharePoint, Confluence, Word)?"
      },
      {
        "id": "b4q3",
        "texto": "Que ferramentas de atendimento/incidentes são usadas e como se integram ao backlog?"
      },
      {
        "id": "b4q4",
        "texto": "Há ferramentas de dados de uso, analytics ou feedback de cliente?"
      },
      {
        "id": "b4q5",
        "texto": "Quais dashboards ou relatórios existem? Quem consome e com que frequência?"
      },
      {
        "id": "b4q6",
        "texto": "Existem templates padrão (especificação, nota de release, ata de refinamento)? São de fato usados?"
      },
      {
        "id": "b4q7",
        "texto": "Há automações ou integrações entre ferramentas? Quanto trabalho manual existe para gerar relatórios?"
      }
    ]
  },
  {
    "numero": 5,
    "titulo": "Métricas, governança e cadências",
    "perguntas": [
      {
        "id": "b5q1",
        "texto": "Quais indicadores a área acompanha hoje? Separe em: entrega (lead time, throughput, previsibilidade), qualidade (bugs, reaberturas, incidentes), cliente (NPS, CSAT, churn, adoção) e negócio (receita, margem, novos clientes)."
      },
      {
        "id": "b5q2",
        "texto": "Esses números saem de uma fonte confiável e automática, ou são montados à mão?"
      },
      {
        "id": "b5q3",
        "texto": "Quais rituais existem (daily, refinamento, review, retrospectiva, comitê de priorização, reunião com comercial)? Quem participa e o que sai deles?"
      },
      {
        "id": "b5q4",
        "texto": "Como o head reporta o andamento da área para a diretoria? Com que frequência e em qual formato?"
      },
      {
        "id": "b5q5",
        "texto": "Como as decisões importantes (priorização, mudança de roadmap, investimento) são registradas?"
      },
      {
        "id": "b5q6",
        "texto": "Existe algum fórum de troca com as outras áreas de produto? O que já é compartilhado entre elas (pessoas, componentes, ferramentas)?"
      },
      {
        "id": "b5q7",
        "texto": "Se você pudesse ter um único indicador confiável amanhã, qual seria?"
      }
    ]
  },
  {
    "numero": 6,
    "titulo": "Dificuldades, dores e oportunidades",
    "perguntas": [
      {
        "id": "b6q1",
        "texto": "Quais são as 3 maiores dificuldades da área hoje? O que mais consome energia do time sem gerar valor?"
      },
      {
        "id": "b6q2",
        "texto": "Onde as demandas mais travam ou atrasam? Em qual etapa do fluxo surgem mais retrabalho ou ruído?"
      },
      {
        "id": "b6q3",
        "texto": "Que reclamações recorrentes vêm de clientes, comercial ou suporte sobre o produto ou sobre a área?"
      },
      {
        "id": "b6q4",
        "texto": "Quais informações vocês precisam e não conseguem obter (ou obtêm com muito esforço)?"
      },
      {
        "id": "b6q5",
        "texto": "Existe dependência forte de pessoas-chave? O que acontece se uma delas sair?"
      },
      {
        "id": "b6q6",
        "texto": "Quais dependências de outras áreas ou de outros produtos mais atrapalham?"
      },
      {
        "id": "b6q7",
        "texto": "O que funciona muito bem e deveria ser preservado ou levado para as outras áreas?"
      },
      {
        "id": "b6q8",
        "texto": "Se você tivesse uma varinha mágica, o que mudaria amanhã na forma de trabalhar?"
      },
      {
        "id": "b6q9",
        "texto": "O que você espera de Product Operations? Em que ela pode ajudar e o que te preocupa?"
      },
      {
        "id": "b6q10",
        "texto": "Há algum projeto ou mudança já em andamento que o diagnóstico precisa considerar?"
      }
    ]
  }
];

export const ARTEFATOS = [
  {
    "id": "visao",
    "nome": "Visão / estratégia do produto"
  },
  {
    "id": "roadmap",
    "nome": "Roadmap"
  },
  {
    "id": "backlog",
    "nome": "Backlog priorizado"
  },
  {
    "id": "okrs",
    "nome": "OKRs / metas do produto"
  },
  {
    "id": "especificacao",
    "nome": "Especificação funcional / histórias"
  },
  {
    "id": "dor-dod",
    "nome": "DoR (Definition of Ready) / DoD (Definition of Done)"
  },
  {
    "id": "plano-release",
    "nome": "Plano de release / calendário"
  },
  {
    "id": "notas-release",
    "nome": "Notas de release"
  },
  {
    "id": "doc-usuario",
    "nome": "Documentação de usuário"
  },
  {
    "id": "raci",
    "nome": "Matriz de papéis (RACI)"
  },
  {
    "id": "dashboard",
    "nome": "Dashboard de indicadores"
  },
  {
    "id": "feedback",
    "nome": "Registro de feedback de clientes"
  },
  {
    "id": "base-suporte",
    "nome": "Base de conhecimento de suporte"
  }
];

export const DIMENSOES = [
  {
    "id": "estrategia",
    "nome": "Estratégia e visão de produto"
  },
  {
    "id": "entrada",
    "nome": "Entrada e priorização de demandas"
  },
  {
    "id": "discovery",
    "nome": "Discovery"
  },
  {
    "id": "roadmap",
    "nome": "Roadmap e planejamento"
  },
  {
    "id": "entrega",
    "nome": "Fluxo de entrega e qualidade"
  },
  {
    "id": "lancamento",
    "nome": "Lançamento e comunicação"
  },
  {
    "id": "sustentacao",
    "nome": "Sustentação e incidentes"
  },
  {
    "id": "papeis",
    "nome": "Clareza de papéis"
  },
  {
    "id": "ferramentas",
    "nome": "Ferramentas e padronização"
  },
  {
    "id": "artefatos",
    "nome": "Artefatos e documentação"
  },
  {
    "id": "metricas",
    "nome": "Métricas e dados"
  },
  {
    "id": "governanca",
    "nome": "Governança e rituais"
  }
];

export const ESCALA = [
  { nota: 1, texto: 'inexistente ou informal' },
  { nota: 2, texto: 'existe, mas depende de pessoas' },
  { nota: 3, texto: 'definido e usado pela maioria' },
  { nota: 4, texto: 'padronizado e medido' },
  { nota: 5, texto: 'otimizado e melhorado continuamente' },
];

export const PERGUNTA_RACI = 'b3q11';
export const ATIVIDADES_RACI = [
  { id: 'priorizar', nome: 'Priorizar backlog' },
  { id: 'roadmap', nome: 'Definir roadmap' },
  { id: 'especificar', nome: 'Escrever especificação' },
  { id: 'aprovar', nome: 'Aprovar entrega' },
  { id: 'comunicar', nome: 'Comunicar release' },
  { id: 'incidente', nome: 'Tratar incidente crítico' },
];
/** Papéis citados na pergunta 1 do bloco 3; editáveis em cada área. */
export const PAPEIS_PADRAO = [
  'Head', 'PM', 'PO', 'Consultor funcional', 'ABAP/dev', 'Arquiteto', 'QA', 'UX', 'Analista de suporte',
];

// ---------------------------------------------------------------------------
// Daqui para baixo NÃO é do roteiro: apoio criado para a aplicação.
// ---------------------------------------------------------------------------

/** Perguntas sim/não derivadas da escala, uma por degrau acima da nota 1. */
export const CRITERIOS = [
  'A prática existe, mesmo que dependa de pessoas?',
  'Está definida e é usada pela maioria?',
  'É padronizada e medida?',
  'É otimizada e melhorada continuamente?',
];

/** Perguntas e artefatos mostrados como apoio ao avaliar cada dimensão. */
export const APOIO: Record<string, { perguntas: string[]; artefatos: string[] }> = {
  estrategia: {"perguntas": ["b1q1", "b1q2", "b1q7"], "artefatos": ["visao", "okrs"]},
  entrada: {"perguntas": ["b1q5", "b2q1", "b2q2", "b2q4"], "artefatos": ["backlog"]},
  discovery: {"perguntas": ["b2q3", "b4q4"], "artefatos": ["feedback"]},
  roadmap: {"perguntas": ["b2q5", "b2q6", "b2q7"], "artefatos": ["roadmap"]},
  entrega: {"perguntas": ["b2q8", "b2q9", "b2q10", "b2q11"], "artefatos": ["dor-dod", "especificacao"]},
  lancamento: {"perguntas": ["b2q6", "b2q12"], "artefatos": ["plano-release", "notas-release", "doc-usuario"]},
  sustentacao: {"perguntas": ["b2q13", "b2q14", "b2q15", "b4q3"], "artefatos": ["base-suporte"]},
  papeis: {"perguntas": ["b3q1", "b3q2", "b3q3", "b3q4", "b3q5", "b3q6", "b3q7", "b3q8", "b3q9", "b3q10", "b3q11"], "artefatos": ["raci"]},
  ferramentas: {"perguntas": ["b4q1", "b4q3", "b4q7"], "artefatos": []},
  artefatos: {"perguntas": ["b4q2", "b4q6"], "artefatos": ["visao", "roadmap", "backlog", "okrs", "especificacao", "dor-dod", "plano-release", "notas-release", "doc-usuario", "raci", "dashboard", "feedback", "base-suporte"]},
  metricas: {"perguntas": ["b4q4", "b4q5", "b5q1", "b5q2", "b5q7"], "artefatos": ["dashboard"]},
  governanca: {"perguntas": ["b5q3", "b5q4", "b5q5", "b5q6"], "artefatos": []},
};

/** Texto inicial da ação sugerida por dimensão; editável na consolidação. */
export const ACAO_SUGERIDA: Record<string, string> = {
  "estrategia": "Criar um modelo curto de visão de produto e um ritual semestral de revisão com os heads.",
  "entrada": "Definir um canal único de entrada e critérios comuns de priorização, com rito próprio para demandas legais.",
  "discovery": "Oferecer um roteiro leve de discovery e apoiar um piloto antes do desenvolvimento.",
  "roadmap": "Adotar um formato único de roadmap, com horizonte e cadência de revisão combinados.",
  "entrega": "Acordar um fluxo mínimo comum, com DoR e DoD escritos e critérios de homologação.",
  "lancamento": "Criar uma lista de verificação de lançamento e um modelo de notas de release.",
  "sustentacao": "Padronizar triagem, SLA e retorno de incidentes ao backlog, com capacidade reservada.",
  "papeis": "Conduzir um acordo de papéis com base na RACI e nas decisões que podem ser delegadas.",
  "ferramentas": "Definir tipos de item e estados comuns e automatizar os relatórios manuais.",
  "artefatos": "Publicar um conjunto mínimo de modelos, com dono e local definidos para cada artefato.",
  "metricas": "Definir um conjunto pequeno de indicadores comuns, com fonte automática.",
  "governanca": "Criar um calendário comum de rituais e um registro de decisões entre os produtos."
};

export const PERGUNTAS = BLOCOS.flatMap((b) => b.perguntas.map((p, i) => ({ ...p, bloco: b.numero, ordem: i + 1 })));
export const nomeDimensao = (id: string) => DIMENSOES.find((d) => d.id === id)?.nome ?? id;
export const nomeArtefato = (id: string) => ARTEFATOS.find((a) => a.id === id)?.nome ?? id;
