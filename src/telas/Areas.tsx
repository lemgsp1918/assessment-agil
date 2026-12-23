import { useState } from 'react';
import { Barra, Campo, Confirmar, data, SeloStatus } from '../componentes';
import { useEstado } from '../estado';
import { confirmadas, progresso } from '../logica';
import { novaArea } from '../modelo';
import { STATUS, type Area, type Status } from '../tipos';
import { totalDimensoes } from './graficos';

export function Areas() {
  const { dados, mudar } = useEstado();
  const criar = () => {
    const a = novaArea(`Área ${dados.areas.length + 1}`);
    mudar((d) => ({ ...d, areas: [...d.areas, a] }));
    location.hash = `#/areas/${a.id}/cadastro`;
  };
  return (
    <>
      <div className="topo"><h1>Áreas</h1><button className="bt" onClick={criar}>Adicionar área</button></div>
      <div className="cartao rola">
        <table className="lista">
          <thead><tr><th>Área</th><th>Head</th><th>Status</th><th>Entrevista</th><th>Respondido</th><th>Notas</th><th /></tr></thead>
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
      {!dados.areas.length && <p className="vazio">Nenhuma área cadastrada. Adicione a primeira para começar.</p>}
    </>
  );
}

export function Cadastro({ area }: { area: Area }) {
  const { mudar, mudarArea } = useEstado();
  const [excluir, setExcluir] = useState(false);
  const set = (p: Partial<Area>) => mudarArea(area.id, (a) => ({ ...a, ...p }));
  return (
    <div className="cartao estreito">
      <div className="duas">
        <Campo rotulo="Nome da área"><input value={area.nome} onChange={(e) => set({ nome: e.target.value })} /></Campo>
        <Campo rotulo="Nome do head"><input value={area.head} onChange={(e) => set({ head: e.target.value })} /></Campo>
        <Campo rotulo="Status da entrevista">
          <select value={area.status} onChange={(e) => set({ status: e.target.value as Status })}>{STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        </Campo>
        <Campo rotulo="Data da entrevista"><input type="date" value={area.data} onChange={(e) => set({ data: e.target.value })} /></Campo>
      </div>
      <Campo rotulo="Produtos"><textarea rows={3} value={area.produtos} onChange={(e) => set({ produtos: e.target.value })} /></Campo>
      <Campo rotulo="Contexto da área"><textarea rows={4} value={area.contexto} onChange={(e) => set({ contexto: e.target.value })} /></Campo>
      <div className="acoes">
        <a className="bt pri" href={`#/areas/${area.id}/entrevista/${area.ultimoPasso}`}>Ir para a entrevista</a>
        <button className="bt perigo" onClick={() => setExcluir(true)}>Excluir área</button>
      </div>
      <Confirmar titulo={`Excluir ${area.nome || 'esta área'}?`} acao="Excluir área" aberta={excluir} aoFechar={() => setExcluir(false)}
        texto="Respostas, notas e síntese desta área serão apagadas. Não é possível desfazer."
        aoConfirmar={() => { mudar((d) => ({ ...d, areas: d.areas.filter((a) => a.id !== area.id) })); location.hash = '#/areas'; }} />
    </div>
  );
}
