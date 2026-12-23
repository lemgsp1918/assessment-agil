import { nomes } from '../componentes';
import { useEstado } from '../estado';
import { alertasRaci, formatar, lacunasArtefatos, oportunidades, REGRAS, resumoDimensoes } from '../logica';
import type { Diagnostico } from '../tipos';
import { MapaDeCalor } from './graficos';
import { NOME_OPORTUNIDADE } from './Painel';

export function Lacunas({ dados }: { dados: Diagnostico }) {
  const l = resumoDimensoes(dados).filter((r) => r.recorrente).sort((a, b) => a.media! - b.media!);
  if (!l.length) return <p className="vazio">Nenhuma lacuna recorrente até agora. É preciso ter nota de pelo menos {REGRAS.minimoAreas} produtos na mesma dimensão.</p>;
  return <ul className="itens">{l.map((r) => <li key={r.id}><b>{r.nome}</b><span>{r.baixas.length} de {r.notas.length} produtos, média {formatar(r.media)}</span><small>{nomes(r.baixas)}</small></li>)}</ul>;
}

export function BoasPraticas({ dados }: { dados: Diagnostico }) {
  const refs = resumoDimensoes(dados).filter((r) => r.referencias.length);
  const rel = dados.areas.filter((a) => a.sintese.boaPratica.trim());
  if (!refs.length && !rel.length) return <p className="vazio">Aparecem aqui os produtos com nota {REGRAS.notaReferencia} ou 5 e as boas práticas registradas na síntese.</p>;
  return (
    <>
      {refs.length > 0 && <><h3>Produtos de referência</h3><ul className="itens">{refs.map((r) => <li key={r.id}><b>{r.nome}</b><small>{r.notas.filter((n) => n.nota >= REGRAS.notaReferencia).map((n) => `${n.area.nome} (${n.nota})`).join(', ')}</small></li>)}</ul></>}
      {rel.length > 0 && <><h3>Relatadas pelos heads</h3><ul className="itens">{rel.map((a) => <li key={a.id}><b>{a.nome}</b><small>{a.sintese.boaPratica}</small></li>)}</ul></>}
    </>
  );
}

export function VozDosHeads({ dados }: { dados: Diagnostico }) {
  const com = dados.areas.filter((a) => a.sintese.dores.some((x) => x.trim()) || a.sintese.boaPratica.trim() || a.sintese.expectativas.trim());
  if (!com.length) return <p className="vazio">Preencha a síntese no fim de cada entrevista para ver as dores e expectativas aqui.</p>;
  return (
    <div className="rola"><table className="lista voz">
      <thead><tr><th>Produto</th><th>3 principais dores</th><th>Boa prática</th><th>Expectativas</th></tr></thead>
      <tbody>{com.map((a) => <tr key={a.id}><td><b>{a.nome}</b><br /><small>{a.head}</small></td>
        <td><ol>{a.sintese.dores.filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ol></td>
        <td>{a.sintese.boaPratica || '–'}</td><td>{a.sintese.expectativas || '–'}</td></tr>)}</tbody>
    </table></div>
  );
}

export function Consolidacao() {
  const { dados, mudar } = useEstado();
  const arts = lacunasArtefatos(dados);
  const raci = dados.areas.map((a) => ({ a, x: alertasRaci(a) })).filter((r) => r.x.length);
  const ops = oportunidades(dados);
  return (
    <>
      <h1>Consolidação</h1>
      <section className="cartao"><h2>Mapa de calor de maturidade</h2><MapaDeCalor dados={dados} /></section>
      <div className="duas">
        <section className="cartao"><h2>Lacunas recorrentes</h2><p className="ajuda">Nota até {REGRAS.notaLacuna} em pelo menos metade dos produtos avaliados.</p><Lacunas dados={dados} /></section>
        <section className="cartao"><h2>Boas práticas</h2><BoasPraticas dados={dados} /></section>
      </div>
      <section className="cartao">
        <h2>Oportunidades para Product Operations</h2>
        <p className="ajuda">O texto da ação é um ponto de partida. Ajuste conforme a conversa com os heads.</p>
        {!ops.length && <p className="vazio">Nenhuma oportunidade identificada ainda.</p>}
        {ops.map((o) => (
          <div className="op" key={o.id}>
            <div><b>{o.nome}</b><span className={`tipo tipo-${o.oportunidade}`}>{NOME_OPORTUNIDADE[o.oportunidade!]}</span>
              <small>{o.baixas.length} de {o.notas.length} produtos com lacuna{o.referencias.length > 0 && `; referência: ${nomes(o.referencias)}`}</small></div>
            <textarea aria-label={`Ação para ${o.nome}`} rows={2} value={o.acao} onChange={(e) => mudar((d) => ({ ...d, acoes: { ...d.acoes, [o.id]: e.target.value } }))} />
          </div>))}
      </section>
      <section className="cartao"><h2>Dores, boas práticas e expectativas</h2><VozDosHeads dados={dados} /></section>
      <div className="duas">
        <section className="cartao"><h2>Artefatos ausentes ou parciais</h2>
          {arts.length ? <table className="lista"><thead><tr><th>Artefato</th><th>Ausente</th><th>Parcial</th><th>Produtos registrados</th></tr></thead>
            <tbody>{arts.map((t) => <tr key={t.id}><td>{t.nome}</td><td className="num">{t.ausentes.length}</td><td className="num">{t.parciais.length}</td><td className="num">{t.registradas}</td></tr>)}</tbody></table>
            : <p className="vazio">Preencha o inventário no bloco 4 das entrevistas.</p>}</section>
        <section className="cartao"><h2>Pontos de atenção na RACI</h2>
          {raci.length ? <ul className="itens">{raci.map(({ a, x }) => <li key={a.id}><b>{a.nome}</b><small>{x.map((y) => `${y.atividade}: ${y.problema}`).join('; ')}</small></li>)}</ul>
            : <p className="vazio">Nenhum conflito nas matrizes preenchidas.</p>}</section>
      </div>
    </>
  );
}
