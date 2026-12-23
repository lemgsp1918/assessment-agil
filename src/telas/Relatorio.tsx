import { useEstado } from '../estado';
import { BoasPraticas, Lacunas, VozDosHeads } from './Consolidacao';
import { MapaDeCalor, Perfil } from './graficos';
import { ListaOportunidades, Numeros } from './Painel';

export function Relatorio() {
  const { dados, exemplo } = useEstado();
  return (
    <div className="relatorio">
      <div className="topo">
        <div><h1>Diagnóstico de Product Operations</h1><p className="ajuda">Retrato em {new Date().toLocaleDateString('pt-BR')}{exemplo && '. Dados de exemplo, fictícios.'}</p></div>
        <div className="acoes nao-imprime"><button className="bt pri" onClick={() => print()}>Imprimir ou salvar em PDF</button></div>
      </div>
      <Numeros dados={dados} />
      <section><h2>Onde Product Operations pode atuar</h2><ListaOportunidades dados={dados} /></section>
      <section className="quebra"><h2>Perfil de maturidade</h2><Perfil dados={dados} /></section>
      <section className="quebra"><h2>Mapa de calor de maturidade</h2><MapaDeCalor dados={dados} ligar={false} /></section>
      <section className="quebra"><h2>Lacunas recorrentes</h2><Lacunas dados={dados} /></section>
      <section className="quebra"><h2>Boas práticas</h2><BoasPraticas dados={dados} /></section>
      <section className="quebra"><h2>Dores, boas práticas e expectativas</h2><VozDosHeads dados={dados} /></section>
    </div>
  );
}
