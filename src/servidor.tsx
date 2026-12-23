import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Campo } from './componentes';
import { Ctx, type Acesso, type Gravacao } from './estado';
import { diagnosticoExemplo } from './exemplo';
import { lerDiagnostico } from './modelo';
import { aplicar, diferencas, type Op, type Papel } from './sync';
import type { Area, Diagnostico } from './tipos';

const PREFIXO = 'diagnostico-product-ops:servidor';
const ESPERA_MS = 1200;
const NOVA_TENTATIVA_MS = 10_000;
const CONSULTA_MS = 60_000;
/** Sem uso por este tempo, para de consultar e deixa o banco adormecer. */
const OCIOSO_MS = 4 * 60_000;

interface Resposta { papel: Papel; revisao: number; dados: unknown; acessos: Record<string, Acesso>; token?: string; igual?: true }
class ErroApi extends Error {
  constructor(readonly status: number, mensagem: string) { super(mensagem); }
}

async function api(rota: string, corpo?: unknown, keepalive = false): Promise<Resposta> {
  const texto = corpo === undefined ? undefined : JSON.stringify(corpo);
  let r: Response;
  try {
    // O navegador limita a 64 KB os envios que sobrevivem ao fechamento da aba.
    r = await fetch(`/api/${rota}`, texto === undefined ? { cache: 'no-store' }
      : { method: 'POST', body: texto, headers: { 'content-type': 'application/json' }, keepalive: keepalive && texto.length < 30_000 });
  } catch { throw new ErroApi(0, 'Sem conexão.'); }
  const j = await r.json().catch(() => null) as (Resposta & { erro?: string }) | null;
  if (!r.ok || !j) throw new ErroApi(r.status, j?.erro ?? (r.status === 429 ? 'Muitas tentativas. Espere um minuto.' : 'O servidor não respondeu como esperado.'));
  return j;
}

function lerLocal<T>(chave: string, padrao: T): T {
  try { return (JSON.parse(localStorage.getItem(chave) ?? 'null') as T) ?? padrao; } catch { return padrao; }
}
const PASSOS = `${PREFIXO}:passos`;

interface Pronto { papel: Papel; dados: Diagnostico; acessos: Record<string, Acesso> }

export function ProvedorServidor({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState<Pronto | null>(null);
  const [entrada, setEntrada] = useState<{ fase: 'carregando' | 'entrar' | 'falha'; texto: string }>({ fase: 'carregando', texto: '' });
  const [gravacao, setGravacao] = useState<Gravacao>({ estado: 'salvo', em: null });
  const [demo, setDemo] = useState<Diagnostico | null>(null);

  // `base` é o último estado do servidor; `local` inclui o que ainda não foi enviado.
  const base = useRef<Diagnostico | null>(null);
  const local = useRef<Diagnostico | null>(null);
  const revisao = useRef(0);
  const dono = useRef('');
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bloqueado = useRef(false);

  const pendentes = () => (base.current && local.current ? diferencas(base.current, local.current) : []);
  /** Guarda no navegador o que falta enviar, para sobreviver a queda de rede ou recarga. */
  const guardar = useCallback(() => {
    if (!dono.current) return;
    const ops = pendentes();
    try {
      if (ops.length) localStorage.setItem(dono.current, JSON.stringify(ops));
      else localStorage.removeItem(dono.current);
    } catch { /* sem espaço: o envio ao servidor continua valendo */ }
  }, []);

  const receber = useCallback((r: Resposta, enviado: Diagnostico | null) => {
    if (r.igual) return;
    const novoDono = `${PREFIXO}:pendente:${r.papel}:${r.papel === 'head' ? (r.dados as Diagnostico).areas[0]?.id : ''}`;
    const trocou = dono.current !== novoDono;
    const passos = lerLocal<Record<string, string>>(PASSOS, {});
    const lido = lerDiagnostico(r.dados);
    const nomes = (r.dados as Diagnostico).areas;
    const novo = { ...lido, areas: lido.areas.map((a, i) => ({ ...a, nome: nomes[i].nome, ultimoPasso: passos[a.id] ?? '1' })) };
    // O que foi digitado durante o envio continua por cima do estado novo.
    const ops: Op[] = trocou ? lerLocal<Op[]>(novoDono, [])
      : local.current && (enviado ?? base.current) ? diferencas((enviado ?? base.current)!, local.current) : [];
    dono.current = novoDono;
    base.current = novo;
    local.current = aplicar(novo, ops);
    revisao.current = r.revisao;
    bloqueado.current = false;
    setPronto({ papel: r.papel, dados: local.current, acessos: r.acessos });
    guardar();
  }, [guardar]);

  /** Executa um pedido por vez, para as respostas chegarem em ordem. */
  const emFila = useCallback(<T,>(f: () => Promise<T>): Promise<T> => {
    const p = fila.current.then(f, f);
    fila.current = p.catch(() => {});
    return p;
  }, []);

  const falhou = useCallback((e: unknown) => {
    const x = e instanceof ErroApi ? e : new ErroApi(-1, 'Erro inesperado. Recarregue a página.');
    if (x.status === 401) {
      guardar();
      dono.current = '';
      base.current = local.current = null;
      setPronto(null);
      setEntrada((x) => (x.fase === 'entrar' ? x : { fase: 'entrar', texto: '' }));
      return;
    }
    const temporario = x.status === 0 || x.status === 429 || x.status >= 500;
    bloqueado.current = !temporario;
    if (!base.current) { setEntrada({ fase: 'falha', texto: x.message }); return; }
    if (!pendentes().length) return;
    setGravacao({ estado: 'erro', texto: temporario ? 'Sem conexão com o servidor. Tentando de novo…' : `Não foi salvo: ${x.message}` });
    if (temporario) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void enviarRef.current(), NOVA_TENTATIVA_MS);
    }
  }, [guardar]);

  const enviar = useCallback((consultar = false, saindo = false) => emFila(async () => {
    if (consultar && !base.current) return;
    const enviado = local.current;
    const ops = pendentes();
    if (!ops.length && !consultar) return;
    if (ops.length && bloqueado.current) return;
    try {
      const r = ops.length ? await api('gravar', { ops }, saindo) : await api(`estado?revisao=${revisao.current}`);
      receber(r, enviado);
      if (ops.length) {
        if (pendentes().length) timer.current = setTimeout(() => void enviarRef.current(), ESPERA_MS);
        else setGravacao({ estado: 'salvo', em: new Date() });
      }
    } catch (e) { falhou(e); }
  }), [emFila, falhou, receber]);
  const enviarRef = useRef(enviar);
  enviarRef.current = enviar;

  const carregar = useCallback(() => emFila(async () => {
    const link = /^#\/entrar\/([\w-]+)$/.exec(location.hash)?.[1];
    try {
      if (link) {
        // Tira o segredo da barra de endereços e do histórico antes de qualquer outra coisa.
        history.replaceState(null, '', '#/');
        dispatchEvent(new HashChangeEvent('hashchange'));
        dono.current = '';
        base.current = local.current = null;
        await api('entrar', { token: link });
      }
      receber(await api('estado'), null);
      if (pendentes().length) void enviarRef.current();
    } catch (e) {
      if (link && e instanceof ErroApi && e.status === 401) { setPronto(null); setEntrada({ fase: 'entrar', texto: e.message }); }
      else falhou(e);
    }
  }), [emFila, falhou, receber]);

  useEffect(() => {
    void carregar();
    let uso = Date.now();
    const usou = () => { uso = Date.now(); };
    const consulta = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - uso < OCIOSO_MS) void enviarRef.current(true);
    }, CONSULTA_MS);
    const visibilidade = () => {
      if (document.visibilityState === 'hidden') { guardar(); void enviarRef.current(false, true); }
      else { usou(); void enviarRef.current(true); }
    };
    const aoSair = (e: BeforeUnloadEvent) => { guardar(); if (pendentes().length) e.preventDefault(); };
    const aoNavegar = () => { if (location.hash.startsWith('#/entrar/')) void carregar(); };
    const eventos = ['pointerdown', 'keydown'] as const;
    eventos.forEach((n) => addEventListener(n, usou, { passive: true }));
    document.addEventListener('visibilitychange', visibilidade);
    addEventListener('beforeunload', aoSair);
    addEventListener('hashchange', aoNavegar);
    return () => {
      clearInterval(consulta);
      clearTimeout(timer.current);
      eventos.forEach((n) => removeEventListener(n, usou));
      document.removeEventListener('visibilitychange', visibilidade);
      removeEventListener('beforeunload', aoSair);
      removeEventListener('hashchange', aoNavegar);
    };
  }, [carregar, guardar]);

  const mudar = useCallback((f: (d: Diagnostico) => Diagnostico) => {
    if (demoRef.current) { setDemo((d) => d && f(d)); return; }
    if (!local.current) return;
    local.current = f(local.current);
    const novo = local.current;
    setPronto((p) => p && { ...p, dados: novo });
    try { localStorage.setItem(PASSOS, JSON.stringify(Object.fromEntries(novo.areas.map((a) => [a.id, a.ultimoPasso])))); } catch { /* conveniência */ }
    guardar();
    if (!pendentes().length) return;
    bloqueado.current = false;
    setGravacao({ estado: 'salvando' });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void enviarRef.current(), ESPERA_MS);
  }, [guardar]);
  const demoRef = useRef(demo);
  demoRef.current = demo;

  const mudarArea = useCallback((id: string, f: (a: Area) => Area) => {
    mudar((d) => ({ ...d, areas: d.areas.map((a) => (a.id === id ? f(a) : a)) }));
  }, [mudar]);

  const servidor = useMemo(() => {
    const acesso = async (area: string, acao: 'gerar' | 'revogar') => {
      await enviarRef.current(); // o produto pode ter acabado de ser criado
      return emFila(async () => {
        const r = await api('acesso', { area, acao });
        // Alterações ainda não enviadas continuam pendentes sobre o estado novo.
        receber(r, null);
        return r;
      });
    };
    return {
      gerarAcesso: async (area: string) => `${location.origin}${location.pathname}#/entrar/${(await acesso(area, 'gerar')).token}`,
      revogarAcesso: async (area: string) => { await acesso(area, 'revogar'); },
      sair: async () => {
        await enviarRef.current();
        if (pendentes().length && !confirm('Há alterações que ainda não foram salvas no servidor. Sair mesmo assim? Elas ficam guardadas neste navegador até você entrar de novo.')) return;
        await api('sair', {}).catch(() => {});
        dono.current = '';
        base.current = local.current = null;
        setPronto(null);
        setDemo(null);
        setEntrada({ fase: 'entrar', texto: '' });
        location.hash = '#/';
      },
    };
  }, [emFila, receber]);

  const usarExemplo = useCallback((sim: boolean) => { setDemo(sim ? diagnosticoExemplo() : null); location.hash = '#/'; }, []);

  const valor = useMemo(() => pronto && {
    dados: demo ?? pronto.dados, exemplo: !!demo, aviso: '', gravacao, mudar, mudarArea, usarExemplo, papel: pronto.papel,
    servidor: { ...servidor, acessos: pronto.acessos },
  }, [pronto, demo, gravacao, mudar, mudarArea, usarExemplo, servidor]);

  if (valor) return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
  if (entrada.fase === 'carregando') return <main className="entrada"><p role="status">Carregando…</p></main>;
  if (entrada.fase === 'falha') {
    return <main className="entrada"><section className="cartao"><h1>Não foi possível abrir o diagnóstico</h1><p>{entrada.texto}</p>
      <button className="bt pri" onClick={() => { setEntrada({ fase: 'carregando', texto: '' }); void carregar(); }}>Tentar de novo</button></section></main>;
  }
  return <Entrar aviso={entrada.texto} aoEntrar={carregar} />;
}

function Entrar({ aviso, aoEntrar }: { aviso: string; aoEntrar: () => Promise<unknown> }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true); setErro('');
    try { await api('entrar', { senha }); await aoEntrar(); }
    catch (x) { setErro((x as Error).message); setOcupado(false); }
  };
  return (
    <main className="entrada">
      <h1>Diagnóstico de Product Operations</h1>
      {aviso && <p className="aviso ruim" role="alert">{aviso}</p>}
      <section className="cartao"><h2>É head de um produto?</h2><p>Abra o link pessoal que a coordenação enviou. Não é preciso senha.</p></section>
      <form className="cartao" onSubmit={enviar}>
        <h2>Coordenação</h2>
        <Campo rotulo="Senha"><input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
        {erro && <p className="aviso ruim" role="alert">{erro}</p>}
        <button className="bt pri" disabled={ocupado}>Entrar</button>
      </form>
    </main>
  );
}
