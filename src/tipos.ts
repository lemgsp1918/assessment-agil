export type Status = 'a-agendar' | 'agendada' | 'em-andamento' | 'concluida';
export const STATUS: { id: Status; nome: string }[] = [
  { id: 'a-agendar', nome: 'A agendar' },
  { id: 'agendada', nome: 'Agendada' },
  { id: 'em-andamento', nome: 'Em andamento' },
  { id: 'concluida', nome: 'Concluída' },
];

export interface Resposta { resposta: string; observacao: string; retomar: boolean }

export type ValorRaci = '' | 'R' | 'A' | 'C' | 'I' | 'A/R';
export const VALORES_RACI: ValorRaci[] = ['', 'R', 'A', 'C', 'I', 'A/R'];
export interface Raci {
  papeis: { id: string; nome: string }[];
  /** atividade → papel → valor */
  celulas: Record<string, Record<string, ValorRaci>>;
}

export type Existe = '' | 'sim' | 'parcial' | 'nao';
export type SimNao = '' | 'sim' | 'nao';
export interface ItemInventario { existe: Existe; local: string; dono: string; atualizado: SimNao; observacao: string }

export interface Revisao { de: number; para: number; motivo: string; em: string }
export interface Avaliacao {
  /** Respostas aos quatro critérios da escala; null = não respondido. */
  criterios: (boolean | null)[];
  nota: number | null;
  evidencias: string;
  justificativa: string;
  confirmada: boolean;
  historico: Revisao[];
}

export interface Sintese { dores: string[]; boaPratica: string; expectativas: string }

export interface Area {
  id: string;
  nome: string;
  head: string;
  produtos: string;
  contexto: string;
  status: Status;
  data: string;
  /** '1'…'6' ou 'sintese': onde a entrevista parou. */
  ultimoPasso: string;
  respostas: Record<string, Resposta>;
  raci: Raci;
  inventario: Record<string, ItemInventario>;
  avaliacoes: Record<string, Avaliacao>;
  sintese: Sintese;
}

/** Nível no organograma: 1 = head, 2 = gestão, 3 = time. A ordem aqui é a ordem na tela. */
export const PAPEIS_SQUAD = [
  { id: 'head', nome: 'Head', nivel: 1 },
  { id: 'pm', nome: 'PM', nivel: 2 },
  { id: 'po', nome: 'PO', nivel: 2 },
  { id: 'sm', nome: 'SM', nivel: 2 },
  { id: 'tech-lead', nome: 'Tech Lead', nivel: 2 },
  { id: 'consultor-funcional', nome: 'Consultor Funcional', nivel: 3 },
  { id: 'abap-dev', nome: 'ABAP/Dev', nivel: 3 },
  { id: 'desenvolvedor', nome: 'Desenvolvedor', nivel: 3 },
  { id: 'backend', nome: 'Backend', nivel: 3 },
  { id: 'frontend', nome: 'Frontend', nivel: 3 },
  { id: 'arquiteto', nome: 'Arquiteto', nivel: 3 },
  { id: 'qa', nome: 'QA', nivel: 3 },
  { id: 'ux', nome: 'UX', nivel: 3 },
  { id: 'analista-suporte', nome: 'Analista de Suporte', nivel: 3 },
  { id: 'pessoa-chave', nome: 'Pessoa Chave', nivel: 3 },
] as const;
export type PapelSquad = (typeof PAPEIS_SQUAD)[number]['id'];

/** O `id` identifica a pessoa; duas pessoas podem ter o mesmo nome. */
export interface Pessoa { id: string; nome: string }
export interface Integrante { pessoaId: string; papel: PapelSquad }
export interface Squad { id: string; areaId: string; nome: string; descricao: string; integrantes: Integrante[] }

export interface Diagnostico {
  versao: 1;
  areas: Area[];
  squads: Squad[];
  /** Só pessoas vinculadas a alguma squad. */
  pessoas: Pessoa[];
  /** Ação de Product Operations por dimensão, quando editada. */
  acoes: Record<string, string>;
}
