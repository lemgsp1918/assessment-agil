import { useState } from 'react';
import { useEstado } from '../estado';
import { exportarExcel } from '../exportar';
import { confirmadas, formatar, media, notasDaArea, oportunidades, progresso, REGRAS } from '../logica';
import { Barra, data, nomes, SeloStatus } from '../componentes';
import type { TipoOportunidade } from '../logica';
import type { Diagnostico } from '../tipos';
import { Perfil, totalDimensoes } from './graficos';

export const NOME_OPORTUNIDADE: Record<TipoOportunidade, string> = {
  replicar: 'Replicar prática interna', padronizar: 'Criar padrão comum', nivelar: 'Nivelar os produtos',
};

export function Andamento({ dados }: { dados: Diagnostico }) {
  return (
    <ol className="andamento">
      {dados.areas.map((a) => (
        <li key={a.id}>
          <a href={`#/areas/${a.id}/entrevista/${a.ultimoPasso}`}>
            <b>{a.nome}</b><small>{a.head || 'Head não informado'}</small>
            <SeloStatus status={a.status} />
            <Barra valor={progresso(a)} rotulo={`Perguntas respondidas em ${a.nome}`} />
            <small>{Math.round(progresso(a) * 100)}% respondido, {confirmadas(a)} de {totalDimensoes} notas confirmadas{a.data && <><br />{data(a.data)}</>}</small>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function ListaOportunidades({ dados, limite }: { dados: Diagnostico; limite?: number }) {
  const ops = oportunidades(dados);
  if (!ops.length) {
    return <p className="vazio">Nenhuma oportunidade identificada ainda. Elas aparecem quando pelo menos {REGRAS.minimoAreas} produtos têm nota na mesma dimensão.</p>;
  }
  return (
    <ol className="oportunidades">
      {ops.slice(0, limite).map((o) => (
        <li key={o.id}>
          <div><b>{o.nome}</b><span className={`tipo tipo-${o.oportunidade}`}>{NOME_OPORTUNIDADE[o.oportunidade!]}</span></div>
          <p>{o.acao}</p>
          <small>{o.baixas.length} de {o.notas.length} produtos com nota até {REGRAS.notaLacuna}; média {formatar(o.media)}.
            {o.referencias.length > 0 && <> Referência: {nomes(o.referencias)}.</>}</small>
        </li>
      ))}
    </ol>
  );
}

export function Numeros({ dados }: { dados: Diagnostico }) {
  const total = dados.areas.length;
  const concluidas = dados.areas.filter((a) => a.status === 'concluida').length;
  const notas = dados.areas.flatMap(notasDaArea);
  const conf = dados.areas.reduce((s, a) => s + confirmadas(a), 0);
  return (
    <dl className="numeros">
      <div><dt>Entrevistas concluídas</dt><dd>{concluidas}<small> de {total}</small></dd></div>
      <div><dt>Notas confirmadas</dt><dd>{conf}<small> de {total * totalDimensoes}</small></dd></div>
      <div><dt>Maturidade média</dt><dd>{formatar(media(notas))}<small> de 5</small></dd></div>
      <div><dt>Oportunidades</dt><dd>{oportunidades(dados).length}<small> de {totalDimensoes} dimensões</small></dd></div>
    </dl>
  );
}

export function Painel() {
  const { dados, exemplo, usarExemplo } = useEstado();
  const [erro, setErro] = useState('');
  const avaliadas = dados.areas.filter((a) => notasDaArea(a).length).length;
  const exportar = async () => {
    setErro('');
    try { await exportarExcel(dados, exemplo); }
    catch { setErro('Não foi possível gerar a planilha. Tente de novo ou use o relatório em PDF.'); }
  };
  return (
    <>
      <div className="topo">
        <h1>Painel executivo</h1>
        <div className="acoes">
          <button className="bt" onClick={exportar}>Exportar Excel</button>
          <a className="bt" href="#/relatorio">Relatório em PDF</a>
        </div>
      </div>
      {erro && <p className="aviso ruim" role="alert">{erro}</p>}
      <Numeros dados={dados} />
      <section><h2>Andamento das entrevistas</h2><Andamento dados={dados} /></section>
      {avaliadas === 0 ? (
        <section className="cartao vazio">
          <h2>Os resultados aparecem depois da primeira avaliação</h2>
          <p>Comece cadastrando os produtos e abrindo uma entrevista. Se quiser conhecer a ferramenta antes, veja com dados fictícios: eles ficam separados dos seus.</p>
          <div className="acoes"><a className="bt pri" href="#/areas">Cadastrar produtos</a>{!exemplo && <button className="bt" onClick={() => usarExemplo(true)}>Ver com dados de exemplo</button>}</div>
        </section>
      ) : (
        <>
          {avaliadas < dados.areas.length && <p className="aviso">Leitura preliminar: {avaliadas} de {dados.areas.length} produtos têm notas.</p>}
          <section className="cartao"><h2>Perfil de maturidade</h2><Perfil dados={dados} /></section>
          <section className="cartao">
            <div className="topo"><h2>Onde Product Operations pode atuar</h2><a href="#/consolidacao">Ver consolidação completa</a></div>
            <ListaOportunidades dados={dados} limite={5} />
          </section>
        </>
      )}
    </>
  );
}
