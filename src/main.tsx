import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SeloStatus } from './componentes';
import { Provedor, useEstado, useRota } from './estado';
import './estilo.css';
import { Areas, Cadastro } from './telas/Areas';
import { Avaliacao } from './telas/Avaliacao';
import { Consolidacao } from './telas/Consolidacao';
import { Dados } from './telas/Dados';
import { Entrevista } from './telas/Entrevista';
import { Painel } from './telas/Painel';
import { Relatorio } from './telas/Relatorio';
import { Squads } from './telas/Squads';
import { ProvedorServidor } from './servidor';

const COMPARTILHADO = import.meta.env.VITE_COMPARTILHADO === 'sim';

const MENU = [['', 'Painel'], ['areas', 'Produtos'], ['consolidacao', 'Consolidação'], ['dados', 'Dados']];

function Tela({ rota }: { rota: string[] }) {
  const { dados, papel } = useEstado();
  const head = papel === 'head';
  // O head só tem o próprio produto: qualquer outro endereço leva à entrevista dele.
  const minha = head ? dados.areas[0] : undefined;
  const dentro = rota[0] === 'areas' && rota[1] === minha?.id && ['entrevista', 'cadastro', 'squads'].includes(rota[2]);
  const [secao, id, aba = 'cadastro', item, acao] = minha && !dentro ? ['areas', minha.id, 'entrevista'] : rota;
  if (!secao) return <Painel />;
  if (secao === 'consolidacao') return <Consolidacao />;
  if (secao === 'relatorio') return <Relatorio />;
  if (secao === 'dados') return <Dados />;
  if (secao === 'areas' && !id) return <Areas />;
  const area = secao === 'areas' ? dados.areas.find((a) => a.id === id) : undefined;
  if (!area) return <div className="vazio"><h1>Página não encontrada</h1><a href="#/">Ir para o painel</a></div>;
  const abas = [['entrevista', 'Entrevista', `/${area.ultimoPasso}`], ['avaliacao', 'Avaliação', ''], ['cadastro', 'Cadastro', ''], ['squads', 'Squads', '']]
    .filter(([k]) => !head || k !== 'avaliacao');
  return (
    <>
      <div className="topo area-topo">
        <div><h1>{area.nome || 'Produto sem nome'}</h1><p>{area.head || 'Head não informado'} <SeloStatus status={area.status} /></p></div>
        <nav className="abas" aria-label="Seções do produto">{abas.map(([k, n, s]) => <a key={k} href={`#/areas/${area.id}/${k}${s}`} aria-current={aba === k ? 'page' : undefined}>{n}</a>)}</nav>
      </div>
      {aba === 'entrevista' ? <Entrevista key={area.id + item} area={area} passo={item ?? area.ultimoPasso} />
        : aba === 'avaliacao' ? <Avaliacao area={area} dimensao={item} />
          : aba === 'squads' ? <Squads area={area} item={item} acao={acao} /> : <Cadastro area={area} />}
    </>
  );
}

function App() {
  const { exemplo, aviso, gravacao, usarExemplo, papel, servidor } = useEstado();
  const rota = useRota();
  return (
    <>
      <header className="nao-imprime">
        <a className="logo" href="#/"><i aria-hidden="true"><b /><b /><b /></i>Diagnóstico de Product Operations</a>
        <span className={`gravacao ${gravacao.estado}`} role="status">
          {gravacao.estado === 'erro' ? gravacao.texto : gravacao.estado === 'salvando' ? 'Salvando…'
            : gravacao.em ? `Salvo às ${gravacao.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}
        </span>
        {papel === 'coordenacao' && <nav className="abas" aria-label="Principal">{MENU.map(([k, n]) => <a key={k} href={`#/${k}`} aria-current={(rota[0] ?? '') === k ? 'page' : undefined}>{n}</a>)}</nav>}
        {servidor && <button className="link" onClick={() => void servidor.sair()}>Sair</button>}
      </header>
      {exemplo && <div className="faixa nao-imprime">Dados de exemplo, fictícios. <button className="link" onClick={() => usarExemplo(false)}>Voltar aos meus dados</button></div>}
      {!servidor && !exemplo && <div className="faixa nao-imprime">Esta versão salva só neste navegador: outras pessoas não veem o que você preenche. <a href="#/dados">Baixar backup</a></div>}
      <main>{aviso && <p className="aviso ruim" role="alert">{aviso}</p>}<Tela rota={rota} /></main>
    </>
  );
}

// Pede ao navegador para não descartar os dados por falta de espaço.
if (!COMPARTILHADO) void navigator.storage?.persist?.();
const Origem = COMPARTILHADO ? ProvedorServidor : Provedor;
createRoot(document.getElementById('root')!).render(<StrictMode><Origem><App /></Origem></StrictMode>);
