import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { formatar } from './logica';
import { STATUS, type Area, type Status } from './tipos';

export const nomeStatus = (s: Status) => STATUS.find((x) => x.id === s)!.nome;
export const SeloStatus = ({ status }: { status: Status }) => <span className={`selo selo-${status}`}>{nomeStatus(status)}</span>;
export const Nota = ({ valor }: { valor: number | null }) => (
  <span className={`nota n${valor === null ? 0 : Math.round(valor)}`}>{valor === null ? '–' : Number.isInteger(valor) ? valor : formatar(valor)}</span>
);
export const nomes = (areas: Area[]) => areas.map((a) => a.nome).join(', ');
export const data = (iso: string) => (/^\d{4}-\d\d-\d\d/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** Dia local de um instante gravado em UTC. */
export const diaLocal = (iso: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');

export function Barra({ valor, rotulo }: { valor: number; rotulo: string }) {
  const p = Math.round(valor * 100);
  return <div className="barra" role="progressbar" aria-label={rotulo} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%` }} /></div>;
}

export function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: ReactNode }) {
  return <label className="campo"><span>{rotulo}</span>{ajuda && <small>{ajuda}</small>}{children}</label>;
}

export function Janela({ titulo, aberta, aoFechar, children }: { titulo: string; aberta: boolean; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);
  return (
    <dialog ref={ref} onClose={aoFechar} aria-label={titulo}>
      {aberta && <><h2>{titulo}</h2>{children}</>}
    </dialog>
  );
}

export function Confirmar({ titulo, texto, acao, aberta, aoFechar, aoConfirmar }: {
  titulo: string; texto: string; acao: string; aberta: boolean; aoFechar: () => void; aoConfirmar: () => void;
}) {
  return (
    <Janela titulo={titulo} aberta={aberta} aoFechar={aoFechar}>
      <p>{texto}</p>
      <div className="acoes">
        <button className="bt perigo" onClick={() => { aoConfirmar(); aoFechar(); }}>{acao}</button>
        <button className="bt" onClick={aoFechar}>Cancelar</button>
      </div>
    </Janela>
  );
}

/** Dica flutuante, por mouse ou teclado. */
export function useDica() {
  const [d, setD] = useState<{ x: number; y: number; abaixo: boolean; conteudo: ReactNode } | null>(null);
  const mostrar = (conteudo: ReactNode) => {
    const abrir = (e: MouseEvent | FocusEvent) => {
      const r = e.currentTarget.getBoundingClientRect();
      const abaixo = r.top < 170;
      setD({ x: Math.min(Math.max(r.left + r.width / 2, 150), innerWidth - 150), y: abaixo ? r.bottom + 6 : r.top - 6, abaixo, conteudo });
    };
    const fechar = () => setD(null);
    // Com o mouse, o foco devolvido por uma janela que fechou não deve reabrir a dica.
    const focar = (e: FocusEvent) => { if (e.currentTarget.matches(':focus-visible')) abrir(e); };
    return { onMouseEnter: abrir, onMouseLeave: fechar, onFocus: focar, onBlur: fechar };
  };
  const dica = d && <div className={`dica ${d.abaixo ? 'abaixo' : ''}`} role="tooltip" style={{ left: d.x, top: d.y }}>{d.conteudo}</div>;
  return { mostrar, dica };
}
