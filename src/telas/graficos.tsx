import { Fragment } from 'react';
import { formatar, media, notasDaArea, resumoDimensoes } from '../logica';
import { DIMENSOES, ESCALA } from '../roteiro';
import type { Diagnostico } from '../tipos';
import { Nota, useDica } from '../componentes';

export function Perfil({ dados }: { dados: Diagnostico }) {
  const { mostrar, dica } = useDica();
  return (
    <div className="rola">
      <div className="perfil">
        <span />
        <div className="trilho cab">{ESCALA.map((e) => <span key={e.nota}><b>{e.nota}</b> {e.texto}</span>)}</div>
        <span className="cab-media">Média</span>
        {resumoDimensoes(dados).map((r) => (
          <Fragment key={r.id}>
            <span className="perfil-nome">{r.nome}</span>
            <div className="trilho" role="img" aria-label={`${r.nome}: média ${formatar(r.media)}. ${r.notas.map((n) => `${n.area.nome}, ${n.nota}`).join('; ')}`}>
              {ESCALA.map((e) => (
                <span key={e.nota}>
                  {r.notas.filter((n) => n.nota === e.nota).map((n) => (
                    <i key={n.area.id} className="ponto" {...mostrar(<><b>{n.area.nome}</b><br />{r.nome}: nota {n.nota}</>)} />
                  ))}
                </span>
              ))}
              {r.media !== null && <em className="marca" style={{ left: `${((r.media - 0.5) / 5) * 100}%` }} />}
            </div>
            <b className="num">{formatar(r.media)}</b>
          </Fragment>
        ))}
      </div>
      {dica}
      <p className="legenda"><i className="ponto" /> um produto <em className="marca" /> média dos produtos avaliados</p>
    </div>
  );
}

export function MapaDeCalor({ dados, ligar = true }: { dados: Diagnostico; ligar?: boolean }) {
  const { mostrar, dica } = useDica();
  const resumo = resumoDimensoes(dados);
  return (
    <>
      <div className="rola">
        <table className="calor">
          <thead><tr><th scope="col">Dimensão</th>{dados.areas.map((a) => <th scope="col" key={a.id}>{a.nome}</th>)}<th scope="col">Média</th></tr></thead>
          <tbody>
            {resumo.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.nome}{r.recorrente && <span className="alerta-mini">▲ lacuna</span>}</th>
                {dados.areas.map((a) => {
                  const v = a.avaliacoes[r.id];
                  const nota = v?.nota ?? null;
                  const classe = `celula n${nota ?? 0} ${nota !== null && !v.confirmada ? 'rascunho' : ''}`;
                  const props = mostrar(
                    <><b>{a.nome}</b><br />{r.nome}: {nota === null ? 'sem nota' : `${nota}, ${ESCALA[nota - 1].texto}`}
                      {nota !== null && !v.confirmada && <><br />Nota ainda não confirmada</>}
                      {v?.justificativa && <><br /><span className="trecho">{v.justificativa}</span></>}</>);
                  const rot = `${a.nome}, ${r.nome}: ${nota ?? 'sem nota'}${nota !== null && !v.confirmada ? ', não confirmada' : ''}`;
                  return <td key={a.id}>{ligar
                    ? <a className={classe} href={`#/areas/${a.id}/avaliacao/${r.id}`} aria-label={rot} {...props}>{nota ?? '–'}</a>
                    : <span className={classe}>{nota ?? '–'}</span>}</td>;
                })}
                <td><b className="num">{formatar(r.media)}</b></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row">Média do produto</th>
            {dados.areas.map((a) => <td key={a.id}><b className="num">{formatar(media(notasDaArea(a)))}</b></td>)}
            <td><b className="num">{formatar(media(dados.areas.flatMap(notasDaArea)))}</b></td></tr></tfoot>
        </table>
      </div>
      {dica}
      <ul className="legenda">
        {ESCALA.map((e) => <li key={e.nota}><Nota valor={e.nota} /> {e.texto}</li>)}
        <li><span className="nota n3 rascunho">3</span> nota não confirmada</li>
        <li><Nota valor={null} /> sem nota, fora da média</li>
      </ul>
    </>
  );
}
export const totalDimensoes = DIMENSOES.length;
