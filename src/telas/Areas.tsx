import { useState } from 'react';
import { Barra, Campo, Confirmar, data, diaLocal, SeloStatus } from '../componentes';
import { useEstado } from '../estado';
import { confirmadas, progresso } from '../logica';
import { ajustarSquads, novaArea } from '../modelo';
import { STATUS, type Area, type Status } from '../tipos';
import { totalDimensoes } from './graficos';

export function Areas() {
  const { dados, mudar } = useEstado();
  const criar = () => {
    const a = novaArea(`Produto ${dados.areas.length + 1}`);
    mudar((d) => ({ ...d, areas: [...d.areas, a] }));
    location.hash = `#/areas/${a.id}/cadastro`;
  };
  return (
    <>
      <div className="topo"><h1>Produtos</h1><button className="bt" onClick={criar}>Adicionar produto</button></div>
      <div className="cartao rola">
        <table className="lista">
          <thead><tr><th>Produto</th><th>Head</th><th>Status</th><th>Entrevista</th><th>Respondido</th><th>Notas</th><th /></tr></thead>
          <tbody>{dados.areas.map((a) => (
            <tr key={a.id}>
              <td><a href={`#/areas/${a.id}/cadastro`}><b>{a.nome}</b></a></td>
              <td>{a.head || '–'}</td><td><SeloStatus status={a.status} /></td><td>{data(a.data) || '–'}</td>
              <td><Barra valor={progresso(a)} rotulo={`Respondido em ${a.nome}`} /></td>
              <td className="num">{confirmadas(a)}/{totalDimensoes}</td>
              <td className="fim">
                <a className="bt pri" href={`#/areas/${a.id}/entrevista/${a.ultimoPasso}`}>{progresso(a) > 0 ? 'Retomar' : 'Iniciar'}</a>
                <a className="bt" href={`#/areas/${a.id}/avaliacao`}>Avaliar</a>
              </td>
            </tr>))}</tbody>
        </table>
      </div>
      {!dados.areas.length && <p className="vazio">Nenhum produto cadastrado. Adicione o primeiro para começar.</p>}
    </>
  );
}

export function Cadastro({ area }: { area: Area }) {
  const { mudar, mudarArea, papel, servidor } = useEstado();
  const head = papel === 'head';
  const [excluir, setExcluir] = useState(false);
  const set = (p: Partial<Area>) => mudarArea(area.id, (a) => ({ ...a, ...p }));
  return (
    <>
    <div className="cartao estreito">
      <div className="duas">
        <Campo rotulo="Nome do produto"><input disabled={head} value={area.nome} onChange={(e) => set({ nome: e.target.value })} /></Campo>
        <Campo rotulo="Nome do head"><input value={area.head} onChange={(e) => set({ head: e.target.value })} /></Campo>
        {!head && <><Campo rotulo="Status da entrevista">
          <select value={area.status} onChange={(e) => set({ status: e.target.value as Status })}>{STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        </Campo>
        <Campo rotulo="Data da entrevista"><input type="date" value={area.data} onChange={(e) => set({ data: e.target.value })} /></Campo></>}
      </div>
      <Campo rotulo="Produtos"><textarea rows={3} value={area.produtos} onChange={(e) => set({ produtos: e.target.value })} /></Campo>
      <Campo rotulo="Contexto do produto"><textarea rows={4} value={area.contexto} onChange={(e) => set({ contexto: e.target.value })} /></Campo>
      <div className="acoes">
        <a className="bt pri" href={`#/areas/${area.id}/entrevista/${area.ultimoPasso}`}>Ir para a entrevista</a>
        {!head && <button className="bt perigo" onClick={() => setExcluir(true)}>Excluir produto</button>}
      </div>
      <Confirmar titulo={`Excluir ${area.nome || 'este produto'}?`} acao="Excluir produto" aberta={excluir} aoFechar={() => setExcluir(false)}
        texto="Respostas, notas, síntese e squads deste produto serão apagadas. Não é possível desfazer."
        aoConfirmar={() => { mudar((d) => ajustarSquads({ ...d, areas: d.areas.filter((a) => a.id !== area.id) })); location.hash = '#/areas'; }} />
    </div>
    {servidor && !head && <AcessoDoHead key={area.id} area={area} />}
    </>
  );
}

function AcessoDoHead({ area }: { area: Area }) {
  const { acessos, gerarAcesso, revogarAcesso } = useEstado().servidor!;
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmar, setConfirmar] = useState<'gerar' | 'revogar' | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ativo = acessos[area.id];
  const executar = async (acao: 'gerar' | 'revogar') => {
    setOcupado(true); setMsg(''); setLink('');
    try {
      if (acao === 'gerar') setLink(await gerarAcesso(area.id));
      else { await revogarAcesso(area.id); setMsg('Acesso revogado.'); }
    } catch (e) { setMsg((e as Error).message); }
    setOcupado(false);
  };
  const copiar = () => navigator.clipboard.writeText(link).then(() => setMsg('Link copiado.'), () => setMsg('Não foi possível copiar. Selecione o link e copie.'));
  return (
    <section className="cartao estreito">
      <h2>Acesso do head</h2>
      <p>O head entra por um link pessoal e vê só este produto: entrevista, RACI, inventário e síntese. Notas, avaliações e observações ficam com a coordenação.</p>
      {ativo ? <p className="ajuda">Link ativo desde {diaLocal(ativo.criadoEm)}. {ativo.ultimoUso ? `Último acesso em ${diaLocal(ativo.ultimoUso)}.` : 'Ainda não foi usado.'}</p> : <p className="ajuda">Nenhum link ativo.</p>}
      {link && <><Campo rotulo="Link pessoal" ajuda="Copie agora: por segurança, ele não aparece de novo. Envie só para o head, pois quem tiver o link entra no produto."><input readOnly value={link} onFocus={(e) => e.target.select()} /></Campo></>}
      {msg && <p role="status">{msg}</p>}
      <div className="acoes">
        {link && <button className="bt pri" onClick={copiar}>Copiar link</button>}
        <button className={`bt ${ativo ? '' : 'pri'}`} disabled={ocupado} onClick={() => (ativo ? setConfirmar('gerar') : void executar('gerar'))}>{ativo ? 'Gerar novo link' : 'Gerar link de acesso'}</button>
        {ativo && <button className="bt perigo" disabled={ocupado} onClick={() => setConfirmar('revogar')}>Revogar acesso</button>}
      </div>
      <Confirmar aberta={!!confirmar} aoFechar={() => setConfirmar(null)} aoConfirmar={() => void executar(confirmar!)}
        titulo={confirmar === 'gerar' ? 'Gerar um novo link?' : 'Revogar o acesso?'} acao={confirmar === 'gerar' ? 'Gerar novo link' : 'Revogar acesso'}
        texto="O link atual para de funcionar na hora. As respostas já salvas continuam guardadas." />
    </section>
  );
}
