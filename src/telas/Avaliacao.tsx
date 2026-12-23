import { useState } from 'react';
import { Campo, diaLocal, Janela, Nota } from '../componentes';
import { useEstado } from '../estado';
import { confirmadas, pendencias, sugerirNota } from '../logica';
import { AVALIACAO_VAZIA } from '../modelo';
import { APOIO, CRITERIOS, DIMENSOES, ESCALA, nomeArtefato, PERGUNTAS } from '../roteiro';
import type { Area, Avaliacao as Av } from '../tipos';

export function Avaliacao({ area, dimensao }: { area: Area; dimensao?: string }) {
  const i = Math.max(0, DIMENSOES.findIndex((d) => d.id === dimensao));
  return (
    <div className="entrevista">
      <nav className="passos" aria-label="Dimensões">
        <p>{confirmadas(area)} de {DIMENSOES.length} confirmadas</p>
        {DIMENSOES.map((d, k) => {
          const a = area.avaliacoes[d.id];
          return (
            <a key={d.id} href={`#/areas/${area.id}/avaliacao/${d.id}`} aria-current={k === i ? 'step' : undefined}>
              <Nota valor={a?.nota ?? null} /><span>{d.nome}<small>{a?.confirmada ? '✓ confirmada' : a?.nota ? 'a confirmar' : 'sem nota'}</small></span>
            </a>);
        })}
      </nav>
      <Ficha key={area.id + DIMENSOES[i].id} area={area} indice={i} />
    </div>
  );
}

function EscolhaNota({ valor, mudar, travada, nome }: { valor: number | null; mudar: (n: number) => void; travada?: boolean; nome: string }) {
  return (
    <fieldset className="escala" disabled={travada}>
      <legend>Nota</legend>
      {ESCALA.map((e) => (
        <label key={e.nota} className={valor === e.nota ? 'sel' : ''}>
          <input type="radio" name={nome} checked={valor === e.nota} onChange={() => mudar(e.nota)} />
          <span className={`nota n${e.nota}`}>{e.nota}</span><span>{e.texto}</span>
        </label>))}
    </fieldset>
  );
}

function Ficha({ area, indice }: { area: Area; indice: number }) {
  const { mudarArea } = useEstado();
  const { id, nome } = DIMENSOES[indice];
  const a = area.avaliacoes[id] ?? AVALIACAO_VAZIA;
  const [revisando, setRevisando] = useState(false);
  const set = (p: Partial<Av>) => mudarArea(area.id, (x) => ({
    ...x, avaliacoes: { ...x.avaliacoes, [id]: { ...(x.avaliacoes[id] ?? AVALIACAO_VAZIA), ...p } },
  }));
  const sugestao = sugerirNota(a.criterios);
  const falta = pendencias(a);
  const prox = DIMENSOES[indice + 1];
  const citar = (t: string) => set({ evidencias: a.evidencias.trim() ? `${a.evidencias.trimEnd()}\n${t}` : t });
  const falas = APOIO[id].perguntas.map((q) => ({ p: PERGUNTAS.find((x) => x.id === q)!, r: area.respostas[q] })).filter((x) => x.r?.resposta.trim() || x.r?.observacao.trim());
  const arts = APOIO[id].artefatos.map((t) => ({ t, v: area.inventario[t] })).filter((x) => x.v?.existe);

  return (
    <div className="conteudo avaliacao">
      <h2>{nome}</h2>
      <div className="lado">
        <div className="cartao">
          {!a.confirmada && (
            <details className="criterios" open={a.nota === null || undefined}>
              <summary>Ajuda para definir a nota</summary>
              {CRITERIOS.map((c, k) => (
                <div key={c} className="criterio"><span>{c}</span>
                  <span role="group" aria-label={c}>
                    {[true, false].map((v) => (
                      <button key={String(v)} aria-pressed={a.criterios[k] === v} onClick={() => set({ criterios: a.criterios.map((x, j) => (j === k ? (x === v ? null : v) : x)) })}>{v ? 'Sim' : 'Não'}</button>))}
                  </span></div>))}
              <p className="sugestao">{sugestao === null ? 'Responda em ordem até o primeiro “não” para ver a nota sugerida.' : <>Nota sugerida: <Nota valor={sugestao} /> {ESCALA[sugestao - 1].texto}
                {a.nota !== sugestao && <button className="bt" onClick={() => set({ nota: sugestao })}>Usar nota {sugestao}</button>}</>}</p>
            </details>)}
          <EscolhaNota nome={`nota-${id}`} valor={a.nota} travada={a.confirmada} mudar={(nota) => set({ nota })} />
          {sugestao !== null && a.nota !== null && a.nota !== sugestao && <p className="aviso">A nota difere da sugerida ({sugestao}). Explique o motivo na justificativa.</p>}
          <Campo rotulo="Evidências" ajuda="O que foi dito ou visto que sustenta a nota."><textarea rows={3} readOnly={a.confirmada} value={a.evidencias} onChange={(e) => set({ evidencias: e.target.value })} /></Campo>
          <Campo rotulo="Justificativa" ajuda="Por que esta nota, e não a de cima ou a de baixo."><textarea rows={3} readOnly={a.confirmada} value={a.justificativa} onChange={(e) => set({ justificativa: e.target.value })} /></Campo>
          <div className="acoes">
            {a.confirmada ? <><span className="ok">✓ Nota confirmada</span><button className="bt" onClick={() => setRevisando(true)}>Revisar nota</button></>
              : <button className="bt pri" disabled={falta.length > 0} onClick={() => set({ confirmada: true })}>Confirmar nota</button>}
            {prox && <a className="bt" href={`#/areas/${area.id}/avaliacao/${prox.id}`}>Próxima: {prox.nome}</a>}
          </div>
          {!a.confirmada && falta.length > 0 && <p className="ajuda">Para confirmar, falta: {falta.join(', ')}.</p>}
          {a.historico.length > 0 && <div className="historico"><h3>Histórico de revisões</h3><ul>{a.historico.map((h, k) => <li key={k}><b>{h.de} para {h.para}</b> em {diaLocal(h.em)}: {h.motivo}</li>)}</ul></div>}
        </div>
        <aside>
          <h3>O que a entrevista trouxe</h3>
          {!falas.length && !arts.length && <p className="vazio">Ainda não há respostas ligadas a esta dimensão.</p>}
          {falas.map(({ p, r }) => (
            <blockquote key={p.id}><small>{p.bloco}.{p.ordem} {p.texto}</small>
              {r.resposta.trim() && <p>{r.resposta}</p>}{r.observacao.trim() && <p><i>Observação: {r.observacao}</i></p>}
              {!a.confirmada && <button className="link" onClick={() => citar(r.resposta.trim() || r.observacao.trim())}>Usar como evidência</button>}</blockquote>))}
          {arts.length > 0 && <ul className="arts">{arts.map(({ t, v }) => <li key={t}><b>{nomeArtefato(t)}</b>: {{ sim: 'existe', parcial: 'parcial', nao: 'não existe' }[v.existe as 'sim']}
            {v.local && `, em ${v.local}`}{v.dono && `, dono: ${v.dono}`}{v.atualizado && (v.atualizado === 'sim' ? ', atualizado' : ', desatualizado')}</li>)}</ul>}
        </aside>
      </div>
      <Janela titulo={`Revisar nota: ${nome}`} aberta={revisando} aoFechar={() => setRevisando(false)}>
        <Revisao atual={a} aoSalvar={(p) => { set(p); setRevisando(false); }} aoCancelar={() => setRevisando(false)} />
      </Janela>
    </div>
  );
}

function Revisao({ atual, aoSalvar, aoCancelar }: { atual: Av; aoSalvar: (p: Partial<Av>) => void; aoCancelar: () => void }) {
  const [n, setN] = useState(atual);
  const [motivo, setMotivo] = useState('');
  const pronto = motivo.trim() && !pendencias(n).length;
  return (
    <>
      <EscolhaNota nome="revisao" valor={n.nota} mudar={(nota) => setN({ ...n, nota })} />
      <Campo rotulo="Evidências"><textarea rows={2} value={n.evidencias} onChange={(e) => setN({ ...n, evidencias: e.target.value })} /></Campo>
      <Campo rotulo="Justificativa"><textarea rows={2} value={n.justificativa} onChange={(e) => setN({ ...n, justificativa: e.target.value })} /></Campo>
      <Campo rotulo="Motivo da revisão"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
      <div className="acoes">
        <button className="bt pri" disabled={!pronto} onClick={() => aoSalvar({
          nota: n.nota, evidencias: n.evidencias, justificativa: n.justificativa,
          historico: [...atual.historico, { de: atual.nota!, para: n.nota!, motivo: motivo.trim(), em: new Date().toISOString() }],
        })}>Salvar revisão</button>
        <button className="bt" onClick={aoCancelar}>Cancelar</button>
      </div>
    </>
  );
}
