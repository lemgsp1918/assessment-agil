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

const MENU = [['', 'Painel'], ['areas', 'Áreas'], ['consolidacao', 'Consolidação'], ['dados', 'Dados']];

function Tela({ rota }: { rota: string[] }) {
  const { dados } = useEstado();
  const [secao, id, aba = 'cadastro', item] = rota;
  if (!secao) return <Painel />;
  if (secao === 'consolidacao') return <Consolidacao />;
  if (secao === 'relatorio') return <Relatorio />;
  if (secao === 'dados') return <Dados />;
  if (secao === 'areas' && !id) return <Areas />;
  const area = secao === 'areas' ? dados.areas.find((a) => a.id === id) : undefined;
  if (!area) return <div className="vazio"><h1>Página não encontrada</h1><a href="#/">Ir para o painel</a></div>;
  const abas = [['entrevista', 'Entrevista', `/${area.ultimoPasso}`], ['avaliacao', 'Avaliação', ''], ['cadastro', 'Cadastro', '']];
  return (
    <>
      <div className="topo area-topo">
        <div><h1>{area.nome || 'Área sem nome'}</h1><p>{area.head || 'Head não informado'} <SeloStatus status={area.status} /></p></div>
        <nav className="abas" aria-label="Seções da área">{abas.map(([k, n, s]) => <a key={k} href={`#/areas/${area.id}/${k}${s}`} aria-current={aba === k ? 'page' : undefined}>{n}</a>)}</nav>
      </div>
      {aba === 'entrevista' ? <Entrevista key={area.id + item} area={area} passo={item ?? area.ultimoPasso} />
        : aba === 'avaliacao' ? <Avaliacao area={area} dimensao={item} /> : <Cadastro area={area} />}
    </>
  );
}

function App() {
  const { exemplo, aviso, gravacao, usarExemplo } = useEstado();
  const rota = useRota();
  return (
    <>
      <header className="nao-imprime">
        <a className="logo" href="#/"><i aria-hidden="true"><b /><b /><b /></i>Diagnóstico de Product Operations</a>
        <span className={`gravacao ${gravacao.estado}`} role="status">
          {gravacao.estado === 'erro' ? 'Não foi possível salvar. Baixe um backup em Dados.' : gravacao.estado === 'salvando' ? 'Salvando…'
            : gravacao.em ? `Salvo às ${gravacao.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}
        </span>
        <nav className="abas" aria-label="Principal">{MENU.map(([k, n]) => <a key={k} href={`#/${k}`} aria-current={(rota[0] ?? '') === k ? 'page' : undefined}>{n}</a>)}</nav>
      </header>
      {exemplo && <div className="faixa nao-imprime">Dados de exemplo, fictícios. <button className="link" onClick={() => usarExemplo(false)}>Voltar aos meus dados</button></div>}
      <main>{aviso && <p className="aviso ruim" role="alert">{aviso}</p>}<Tela rota={rota} /></main>
    </>
  );
}

// Pede ao navegador para não descartar os dados por falta de espaço.
void navigator.storage?.persist?.();
createRoot(document.getElementById('root')!).render(<StrictMode><Provedor><App /></Provedor></StrictMode>);
