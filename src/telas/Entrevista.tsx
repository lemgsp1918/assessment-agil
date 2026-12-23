import { useEffect, useState, type KeyboardEvent } from 'react';
import { Campo } from '../componentes';
import { useEstado } from '../estado';
import { alertasRaci, confirmadas, progresso, progressoBloco } from '../logica';
import { ITEM_VAZIO, novoId, RESPOSTA_VAZIA } from '../modelo';
import { ARTEFATOS, ATIVIDADES_RACI, BLOCOS, PERGUNTA_RACI, PERGUNTAS, type Pergunta } from '../roteiro';
import { VALORES_RACI, type Area, type Existe, type ItemInventario, type Resposta, type SimNao, type Sintese, type ValorRaci } from '../tipos';
import { totalDimensoes } from './graficos';

/** Primeiro registro inicia a entrevista. */
const iniciar = (a: Area): Area => (a.status === 'a-agendar' || a.status === 'agendada' ? { ...a, status: 'em-andamento' } : a);

/** Ctrl+Enter avança para a próxima resposta. */
function avancar(e: KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  const todas = [...document.querySelectorAll<HTMLElement>('[data-resposta]')];
  const prox = todas[todas.indexOf(e.currentTarget) + 1] ?? document.querySelector<HTMLElement>('[data-proximo]');
  prox?.focus();
  prox?.scrollIntoView({ block: 'center' });
}

export function Entrevista({ area, passo }: { area: Area; passo: string }) {
  const { mudarArea } = useEstado();
  const passos = [...BLOCOS.map((b) => String(b.numero)), 'sintese'];
  const atual = passos.includes(passo) ? passo : '1';
  const bloco = BLOCOS.find((b) => String(b.numero) === atual);
  const i = passos.indexOf(atual);
  const nomePasso = (p: string) => (p === 'sintese' ? 'Síntese' : `Bloco ${p}`);

  useEffect(() => {
    if (area.ultimoPasso !== atual) mudarArea(area.id, (a) => ({ ...a, ultimoPasso: atual }));
  }, [area.id, area.ultimoPasso, atual, mudarArea]);

  // No celular os passos rolam na horizontal: mantém o atual visível.
  useEffect(() => {
    document.querySelector('.passos [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [atual]);

  return (
    <div className="entrevista">
      <nav className="passos" aria-label="Blocos da entrevista">
        {BLOCOS.map((b) => {
          const p = progressoBloco(area, b.numero);
          return (
            <a key={b.numero} href={`#/areas/${area.id}/entrevista/${b.numero}`} aria-current={String(b.numero) === atual ? 'step' : undefined}>
              <span className={`bolha ${p.feitas === p.total ? 'cheia' : ''}`}>{p.feitas === p.total ? '✓' : b.numero}</span>
              <span>{b.titulo}<small>{p.feitas} de {p.total}{p.retomar > 0 && <b className="retomar">, {p.retomar} a retomar</b>}</small></span>
            </a>
          );
        })}
        <a href={`#/areas/${area.id}/entrevista/sintese`} aria-current={atual === 'sintese' ? 'step' : undefined}>
          <span className="bolha">S</span><span>Síntese<small>Dores, boa prática e expectativas</small></span>
        </a>
      </nav>
      <div className="conteudo">
        {bloco ? (
          <>
            <h2>Bloco {bloco.numero}: {bloco.titulo}</h2>
            <p className="ajuda">Ctrl + Enter leva para a próxima resposta.</p>
            {bloco.perguntas.map((p, k) => (
              <div key={p.id}>
                {p.grupo && p.grupo !== bloco.perguntas[k - 1]?.grupo && <h3 className="grupo">{p.grupo}</h3>}
                <PerguntaCartao area={area} pergunta={p} numero={`${bloco.numero}.${k + 1}`} />
              </div>
            ))}
            {bloco.numero === 4 && <Inventario area={area} />}
          </>
        ) : <SinteseForm area={area} />}
        <div className="rodape-passos">
          {i > 0 ? <a className="bt" href={`#/areas/${area.id}/entrevista/${passos[i - 1]}`}>Voltar para {nomePasso(passos[i - 1])}</a> : <span />}
          {i < passos.length - 1 && <a className="bt pri" data-proximo href={`#/areas/${area.id}/entrevista/${passos[i + 1]}`}>Avançar para {nomePasso(passos[i + 1])}</a>}
        </div>
      </div>
    </div>
  );
}

function PerguntaCartao({ area, pergunta, numero }: { area: Area; pergunta: Pergunta; numero: string }) {
  const { mudarArea, papel } = useEstado();
  const head = papel === 'head';
  const r = area.respostas[pergunta.id] ?? RESPOSTA_VAZIA;
  const [obs, setObs] = useState(!!r.observacao);
  const set = (p: Partial<Resposta>) => mudarArea(area.id, (a) => iniciar({
    ...a, respostas: { ...a.respostas, [pergunta.id]: { ...(a.respostas[pergunta.id] ?? RESPOSTA_VAZIA), ...p } },
  }));
  const id = `r-${pergunta.id}`;
  return (
    <article className={`pergunta ${r.retomar ? 'marcada' : ''}`}>
      <label htmlFor={id}><span className="numero">{numero}</span>{pergunta.texto}</label>
      {pergunta.id === PERGUNTA_RACI && <MatrizRaci area={area} />}
      <textarea id={id} data-resposta rows={2} value={r.resposta} onKeyDown={avancar} onChange={(e) => set({ resposta: e.target.value })}
        placeholder={pergunta.id === PERGUNTA_RACI ? 'Comentários sobre a matriz' : head ? 'Sua resposta' : 'Resposta do head'} />
      {obs && !head && <textarea className="obs" rows={1} value={r.observacao} onChange={(e) => set({ observacao: e.target.value })}
        aria-label={`Observação da pergunta ${numero}`} placeholder="Observação do entrevistador" />}
      <div className="pe">
        {!obs && !head && <button className="link" onClick={() => setObs(true)}>Adicionar observação</button>}
        <label><input type="checkbox" checked={r.retomar} onChange={(e) => set({ retomar: e.target.checked })} /> Retomar depois</label>
      </div>
    </article>
  );
}

function MatrizRaci({ area }: { area: Area }) {
  const { mudarArea } = useEstado();
  const { papeis, celulas } = area.raci;
  const alertas = alertasRaci(area);
  const marcar = (atv: string, papel: string, v: ValorRaci) => mudarArea(area.id, (a) => iniciar({
    ...a, raci: { ...a.raci, celulas: { ...a.raci.celulas, [atv]: { ...a.raci.celulas[atv], [papel]: v } } },
  }));
  const setPapeis = (f: (p: Area['raci']['papeis']) => Area['raci']['papeis']) =>
    mudarArea(area.id, (a) => ({ ...a, raci: { ...a.raci, papeis: f(a.raci.papeis) } }));
  const remover = (id: string) => mudarArea(area.id, (a) => ({
    ...a, raci: {
      papeis: a.raci.papeis.filter((x) => x.id !== id),
      celulas: Object.fromEntries(Object.entries(a.raci.celulas).map(([k, l]) => [k, Object.fromEntries(Object.entries(l).filter(([p]) => p !== id))])),
    },
  }));
  return (
    <div className="raci">
      <p className="ajuda">R executa, A aprova e responde pelo resultado, C é consultado, I é informado.</p>
      <div className="rola">
        <table className="grade">
          <thead><tr><th>Atividade</th>{papeis.map((p) => (
            <th key={p.id}>
              <textarea rows={2} aria-label="Nome do papel" value={p.nome} onChange={(e) => setPapeis((x) => x.map((y) => (y.id === p.id ? { ...y, nome: e.target.value.replace(/\n/g, ' ') } : y)))} />
              {papeis.length > 1 && !ATIVIDADES_RACI.some((t) => celulas[t.id]?.[p.id]) && <button className="link" aria-label={`Remover papel ${p.nome}`} onClick={() => remover(p.id)}>remover</button>}
            </th>))}</tr></thead>
          <tbody>{ATIVIDADES_RACI.map((t) => (
            <tr key={t.id}><th scope="row">{t.nome}</th>{papeis.map((p) => {
              const v = celulas[t.id]?.[p.id] ?? '';
              return <td key={p.id}><select className={v ? 'tem' : ''} aria-label={`${t.nome}, ${p.nome}`} value={v} onChange={(e) => marcar(t.id, p.id, e.target.value as ValorRaci)}>
                {VALORES_RACI.map((o) => <option key={o} value={o}>{o || '–'}</option>)}</select></td>;
            })}</tr>))}</tbody>
        </table>
      </div>
      <button className="link" onClick={() => setPapeis((x) => [...x, { id: novoId(), nome: 'Novo papel' }])}>Adicionar papel</button>
      {alertas.length > 0 && <ul className="aviso">{alertas.map((x) => <li key={x.atividade + x.problema}>{x.atividade}: {x.problema}</li>)}</ul>}
    </div>
  );
}

function Inventario({ area }: { area: Area }) {
  const { mudarArea } = useEstado();
  const set = (id: string, p: Partial<ItemInventario>) => mudarArea(area.id, (a) => iniciar({
    ...a, inventario: { ...a.inventario, [id]: { ...(a.inventario[id] ?? ITEM_VAZIO), ...p } },
  }));
  const feitos = ARTEFATOS.filter((t) => area.inventario[t.id]?.existe).length;
  return (
    <section className="cartao">
      <h3>Inventário de artefatos <small>{feitos} de {ARTEFATOS.length} registrados</small></h3>
      <div className="rola">
        <table className="grade inventario">
          <thead><tr><th>Artefato</th><th>Existe?</th><th>Ferramenta / local</th><th>Dono</th><th>Atualizado?</th><th>Observação</th></tr></thead>
          <tbody>{ARTEFATOS.map(({ id, nome }) => {
            const v = area.inventario[id] ?? ITEM_VAZIO;
            return (
              <tr key={id}><th scope="row">{nome}</th>
                <td><select aria-label={`${nome}: existe?`} value={v.existe} onChange={(e) => set(id, { existe: e.target.value as Existe })}>
                  <option value="">–</option><option value="sim">Sim</option><option value="parcial">Parcial</option><option value="nao">Não</option></select></td>
                <td><input aria-label={`${nome}: ferramenta ou local`} value={v.local} onChange={(e) => set(id, { local: e.target.value })} /></td>
                <td><input aria-label={`${nome}: dono`} value={v.dono} onChange={(e) => set(id, { dono: e.target.value })} /></td>
                <td><select aria-label={`${nome}: atualizado?`} value={v.atualizado} onChange={(e) => set(id, { atualizado: e.target.value as SimNao })}>
                  <option value="">–</option><option value="sim">Sim</option><option value="nao">Não</option></select></td>
                <td><input aria-label={`${nome}: observação`} value={v.observacao} onChange={(e) => set(id, { observacao: e.target.value })} /></td>
              </tr>);
          })}</tbody>
        </table>
      </div>
    </section>
  );
}

function SinteseForm({ area }: { area: Area }) {
  const { mudarArea, papel } = useEstado();
  const head = papel === 'head';
  const s = area.sintese;
  const set = (p: Partial<Sintese>) => mudarArea(area.id, (a) => ({ ...a, sintese: { ...a.sintese, ...p } }));
  const faltam = PERGUNTAS.length - Math.round(progresso(area) * PERGUNTAS.length);
  const Dito = ({ id, usar }: { id: string; usar?: (t: string) => void }) => {
    const t = area.respostas[id]?.resposta.trim();
    if (!t) return null;
    return <blockquote><small>Dito na entrevista</small><p>{t}</p>{usar && <button className="link" onClick={() => usar(t)}>Usar este texto</button>}</blockquote>;
  };
  return (
    <>
      <h2>Síntese da entrevista</h2>
      <section className="cartao">
        <h3>As 3 principais dores</h3>
        <Dito id="b6q1" />
        {s.dores.map((d, i) => <Campo key={i} rotulo={`Dor ${i + 1}`}><input value={d} onChange={(e) => set({ dores: s.dores.map((x, k) => (k === i ? e.target.value : x)) })} /></Campo>)}
      </section>
      <section className="cartao">
        <h3>Uma boa prática a replicar</h3>
        <Dito id="b6q7" usar={s.boaPratica ? undefined : (t) => set({ boaPratica: t })} />
        <textarea aria-label="Boa prática a replicar" rows={2} value={s.boaPratica} onChange={(e) => set({ boaPratica: e.target.value })} />
      </section>
      <section className="cartao">
        <h3>{head ? 'O que você espera de Product Operations' : 'Expectativas do head em relação a Product Operations'}</h3>
        <Dito id="b6q9" usar={s.expectativas ? undefined : (t) => set({ expectativas: t })} />
        <textarea aria-label="Expectativas do head" rows={3} value={s.expectativas} onChange={(e) => set({ expectativas: e.target.value })} />
      </section>
      <section className="cartao">
        {area.status === 'concluida' ? (
          <><h3>Entrevista concluída</h3><p>{head ? 'Obrigado. Suas respostas já estão com a coordenação, e você ainda pode ajustá-las.' : `Próximo passo: avaliar as ${totalDimensoes} dimensões. ${confirmadas(area)} já têm nota confirmada.`}</p></>
        ) : (
          <><h3>Encerrar a entrevista</h3><p>{faltam ? `${faltam} de ${PERGUNTAS.length} perguntas estão sem resposta. Você pode concluir assim mesmo e completar depois.` : 'Todas as perguntas foram respondidas.'}</p></>
        )}
        <div className="acoes">
          {area.status !== 'concluida' && <button className="bt pri" onClick={() => mudarArea(area.id, (a) => ({ ...a, status: 'concluida' }))}>Concluir entrevista</button>}
          {!head && <a className={`bt ${area.status === 'concluida' ? 'pri' : ''}`} href={`#/areas/${area.id}/avaliacao`}>Avaliar maturidade</a>}
        </div>
      </section>
    </>
  );
}
