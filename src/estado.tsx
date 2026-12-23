import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { diagnosticoExemplo } from './exemplo';
import { lerDiagnostico, novoDiagnostico } from './modelo';
import type { Papel } from './sync';
import type { Area, Diagnostico } from './tipos';

const CHAVE = 'diagnostico-product-ops';
const CHAVE_EXEMPLO = `${CHAVE}:exemplo`;
const CHAVE_MODO = `${CHAVE}:modo`;
const ESPERA_MS = 300;

export type Gravacao = { estado: 'salvo'; em: Date | null } | { estado: 'salvando' } | { estado: 'erro'; texto: string };
export interface Acesso { criadoEm: string; ultimoUso: string | null }

function carregar(exemplo: boolean): { dados: Diagnostico; aviso: string } {
  const chave = exemplo ? CHAVE_EXEMPLO : CHAVE;
  const vazio = () => (exemplo ? diagnosticoExemplo() : novoDiagnostico());
  const bruto = localStorage.getItem(chave);
  if (!bruto) return { dados: vazio(), aviso: '' };
  try {
    return { dados: lerDiagnostico(JSON.parse(bruto)), aviso: '' };
  } catch {
    // Preserva o conteúdo ilegível em vez de sobrescrevê-lo.
    localStorage.setItem(`${chave}:ilegivel`, bruto);
    return { dados: vazio(), aviso: 'Os dados salvos não puderam ser lidos. Uma cópia foi guardada no navegador; restaure um backup na tela Dados.' };
  }
}

interface Contexto {
  dados: Diagnostico;
  exemplo: boolean;
  aviso: string;
  gravacao: Gravacao;
  mudar: (f: (d: Diagnostico) => Diagnostico) => void;
  mudarArea: (id: string, f: (a: Area) => Area) => void;
  usarExemplo: (sim: boolean) => void;
  papel: Papel;
  /** Presente quando os dados vêm do banco compartilhado. */
  servidor?: {
    acessos: Record<string, Acesso>;
    /** Devolve o link pessoal do produto; o anterior deixa de valer. */
    gerarAcesso: (area: string) => Promise<string>;
    revogarAcesso: (area: string) => Promise<void>;
    sair: () => Promise<void>;
  };
}
export const Ctx = createContext<Contexto | null>(null);

export function Provedor({ children }: { children: ReactNode }) {
  const [exemplo, setExemplo] = useState(() => localStorage.getItem(CHAVE_MODO) === 'exemplo');
  const [inicial] = useState(() => carregar(exemplo));
  const [dados, setDados] = useState(inicial.dados);
  const [aviso, setAviso] = useState(inicial.aviso);
  const [gravacao, setGravacao] = useState<Gravacao>({ estado: 'salvo', em: null });
  const pendente = useRef<{ chave: string; dados: Diagnostico } | null>(null);
  const chave = exemplo ? CHAVE_EXEMPLO : CHAVE;
  const chaveAtual = useRef(chave);
  chaveAtual.current = chave;

  const gravar = useCallback(() => {
    const p = pendente.current;
    if (!p) return;
    try {
      localStorage.setItem(p.chave, JSON.stringify(p.dados));
      pendente.current = null;
      setGravacao({ estado: 'salvo', em: new Date() });
    } catch {
      setGravacao({ estado: 'erro', texto: 'Não foi possível salvar. Baixe um backup em Dados.' });
    }
  }, []);

  // Só alterações feitas pelo usuário marcam gravação pendente.
  const alterado = useRef(false);
  useEffect(() => {
    if (!alterado.current) return;
    alterado.current = false;
    pendente.current = { chave: chaveAtual.current, dados };
    setGravacao({ estado: 'salvando' });
    const t = setTimeout(gravar, ESPERA_MS);
    return () => clearTimeout(t);
  }, [dados, gravar]);

  useEffect(() => {
    const aoSair = () => gravar();
    const aoOcultar = () => { if (document.visibilityState === 'hidden') gravar(); };
    // Outra aba gravou: recarrega para não sobrescrever o trabalho dela.
    const aoMudar = (e: StorageEvent) => {
      if (e.key === chaveAtual.current && e.newValue && !pendente.current) {
        setDados(carregar(chaveAtual.current === CHAVE_EXEMPLO).dados);
      }
    };
    addEventListener('pagehide', aoSair);
    document.addEventListener('visibilitychange', aoOcultar);
    addEventListener('storage', aoMudar);
    return () => {
      removeEventListener('pagehide', aoSair);
      document.removeEventListener('visibilitychange', aoOcultar);
      removeEventListener('storage', aoMudar);
    };
  }, [gravar]);

  const mudar = useCallback((f: (d: Diagnostico) => Diagnostico) => {
    alterado.current = true;
    setDados(f);
  }, []);
  const mudarArea = useCallback((id: string, f: (a: Area) => Area) => {
    mudar((d) => ({ ...d, areas: d.areas.map((a) => (a.id === id ? f(a) : a)) }));
  }, [mudar]);
  const usarExemplo = useCallback((sim: boolean) => {
    gravar();
    if (sim) localStorage.setItem(CHAVE_MODO, 'exemplo');
    else { localStorage.removeItem(CHAVE_MODO); localStorage.removeItem(CHAVE_EXEMPLO); }
    const c = carregar(sim);
    setExemplo(sim);
    setDados(c.dados);
    setAviso(c.aviso);
    location.hash = '#/';
  }, [gravar]);

  const valor = useMemo(() => ({ dados, exemplo, aviso, gravacao, mudar, mudarArea, usarExemplo, papel: 'coordenacao' as const }),
    [dados, exemplo, aviso, gravacao, mudar, mudarArea, usarExemplo]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useEstado() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useEstado fora do Provedor');
  return c;
}

const lerRota = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
export function useRota() {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => { setRota(lerRota()); scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return rota;
}
