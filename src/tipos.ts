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

export interface Diagnostico {
  versao: 1;
  areas: Area[];
  /** Ação de Product Operations por dimensão, quando editada. */
  acoes: Record<string, string>;
}
