import { useState } from 'react';
import { Confirmar, Janela } from '../componentes';
import { useEstado } from '../estado';
import { exportarBackup, exportarExcel } from '../exportar';
import { confirmadas, progresso } from '../logica';
import { lerDiagnostico, novoDiagnostico, novoId } from '../modelo';
import { importarSquads } from '../squads';
import type { Area, Diagnostico } from '../tipos';
import { totalDimensoes } from './graficos';

const NOVA = '+';
const IGNORAR = '';
const preenchida = (d: Diagnostico, a: Area) => d.squads.some((s) => s.areaId === a.id) || progresso(a) > 0 || !!a.head.trim() || !!a.produtos.trim() || !!a.contexto.trim()
  || Object.keys(a.inventario).length > 0 || Object.keys(a.avaliacoes).length > 0 || a.sintese.dores.some((x) => x.trim());
const resumo = (a: Area) => `${a.head || 'sem head'}, ${Math.round(progresso(a) * 100)}% respondido, ${confirmadas(a)} de ${totalDimensoes} notas`;

export function Dados() {
  const { dados, exemplo, mudar, usarExemplo, servidor } = useEstado();
  const [novo, setNovo] = useState<Diagnostico | null>(null);
  const [apagar, setApagar] = useState(false);
  const [msg, setMsg] = useState<{ ruim: boolean; texto: string } | null>(null);
  const abrir = async (f?: File) => {
    if (!f) return;
    setMsg(null);
    try { setNovo(lerDiagnostico(JSON.parse(await f.text()))); }
    catch { setMsg({ ruim: true, texto: 'Este arquivo não é um backup do diagnóstico. Escolha o arquivo .json baixado nesta tela.' }); }
  };
  const excel = () => exportarExcel(dados, exemplo).catch(() => setMsg({ ruim: true, texto: 'Não foi possível gerar a planilha.' }));
  return (
    <>
      <h1>Dados</h1>
      <p className="aviso">{servidor ? 'As entrevistas ficam no banco compartilhado. Baixe um backup de tempos em tempos, principalmente antes de importar ou excluir.'
        : 'As entrevistas ficam salvas somente neste navegador. Limpar os dados do navegador apaga tudo: baixe um backup depois de cada entrevista.'}</p>
      {msg && <p className={`aviso ${msg.ruim ? 'ruim' : 'bom'}`} role="status">{msg.texto}</p>}
      <div className="duas">
        <section className="cartao"><h2>Exportar resultados</h2><p>Planilha com mapa de calor, avaliações, sínteses, respostas, RACI, inventário e oportunidades.</p>
          <div className="acoes"><button className="bt pri" onClick={excel}>Exportar Excel</button><a className="bt" href="#/relatorio">Relatório em PDF</a></div></section>
        <section className="cartao"><h2>Backup</h2><p>Guarda tudo em um arquivo. Ao importar, você escolhe o destino de cada produto, então dá para juntar arquivos de pessoas diferentes.</p>
          <div className="acoes"><button className="bt pri" onClick={() => exportarBackup(dados, exemplo)}>Baixar backup</button>
            {!exemplo && <label className="bt arquivo">Importar backup<input type="file" accept=".json,application/json" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ''; }} /></label>}</div></section>
        <section className="cartao"><h2>Dados de exemplo</h2><p>{exemplo ? 'Você está vendo dados fictícios. Seus dados reais continuam guardados.' : 'Veja a ferramenta com produtos fictícios, sem alterar os seus dados.'}</p>
          <button className="bt" onClick={() => usarExemplo(!exemplo)}>{exemplo ? 'Voltar aos meus dados' : 'Ver com dados de exemplo'}</button></section>
        {!exemplo && !servidor && <section className="cartao"><h2>Recomeçar</h2><p>Apaga todos os produtos e volta aos 8 produtos em branco.</p><button className="bt perigo" onClick={() => setApagar(true)}>Apagar tudo</button></section>}
      </div>
      <Janela titulo="Importar backup" aberta={!!novo} aoFechar={() => setNovo(null)}>
        {novo && <Importar backup={novo} aoCancelar={() => setNovo(null)} aoConcluir={(n) => { setNovo(null); setMsg({ ruim: false, texto: n === 1 ? '1 produto importado.' : `${n} produtos importados.` }); }} />}
      </Janela>
      <Confirmar titulo="Apagar todos os dados?" acao="Apagar tudo" aberta={apagar} aoFechar={() => setApagar(false)}
        texto="Todas as entrevistas e notas serão apagadas. Sem um backup, não é possível recuperar."
        aoConfirmar={() => { mudar(novoDiagnostico); setMsg({ ruim: false, texto: 'Dados apagados.' }); }} />
    </>
  );
}

function Importar({ backup, aoCancelar, aoConcluir }: { backup: Diagnostico; aoCancelar: () => void; aoConcluir: (n: number) => void }) {
  const { dados, mudar } = useEstado();
  const vindas = backup.areas.filter((a) => preenchida(backup, a));
  const [destino, setDestino] = useState<Record<string, string>>(() => {
    // Sugere o mesmo produto só quando o destino está vazio; substituir é sempre escolha de quem importa.
    const usados = new Set<string>();
    return Object.fromEntries(vindas.map((a) => {
      const igual = dados.areas.find((x) => !usados.has(x.id) && !preenchida(dados, x) && (x.id === a.id || x.nome.trim().toLowerCase() === a.nome.trim().toLowerCase()));
      if (igual) usados.add(igual.id);
      return [a.id, igual?.id ?? NOVA];
    }));
  });
  const escolhidos = Object.values(destino).filter((x) => x !== IGNORAR && x !== NOVA);
  const repetido = new Set(escolhidos).size !== escolhidos.length;
  const substituidas = dados.areas.filter((a) => escolhidos.includes(a.id) && preenchida(dados, a));
  const total = Object.values(destino).filter((x) => x !== IGNORAR).length;
  const importar = () => {
    mudar((d) => {
      const areas = [...d.areas];
      const ids: Record<string, string> = {};
      for (const a of vindas) {
        const para = destino[a.id];
        if (para === NOVA) { ids[a.id] = novoId(); areas.push({ ...a, id: ids[a.id] }); }
        else if (para !== IGNORAR) {
          const i = areas.findIndex((x) => x.id === para);
          if (i >= 0) { ids[a.id] = para; areas[i] = { ...a, id: para }; }
        }
      }
      return importarSquads({ ...d, areas, acoes: { ...backup.acoes, ...d.acoes } }, backup, ids);
    });
    aoConcluir(total);
  };
  if (!vindas.length) return <><p>Este backup não tem nenhum produto preenchido.</p><div className="acoes"><button className="bt" onClick={aoCancelar}>Fechar</button></div></>;
  return (
    <>
      <p>Escolha para onde vai cada produto preenchido do arquivo.</p>
      {vindas.map((a) => (
        <label className="campo" key={a.id}><span>{a.nome}</span><small>{resumo(a)}</small>
          <select value={destino[a.id]} onChange={(e) => setDestino({ ...destino, [a.id]: e.target.value })}>
            <option value={NOVA}>Criar um produto novo</option>
            {dados.areas.map((x) => <option key={x.id} value={x.id}>{preenchida(dados, x) ? 'Substituir' : 'Preencher'} {x.nome || 'produto sem nome'}</option>)}
            <option value={IGNORAR}>Não importar</option>
          </select></label>))}
      {repetido && <p className="aviso ruim" role="alert">Dois produtos do arquivo estão indo para o mesmo destino.</p>}
      {substituidas.length > 0 && <p className="aviso ruim" role="alert">O conteúdo atual será apagado em: {substituidas.map((a) => a.nome).join(', ')}.</p>}
      <div className="acoes"><button className={`bt ${substituidas.length ? 'perigo' : 'pri'}`} disabled={repetido || !total} onClick={importar}>{substituidas.length ? 'Importar e substituir' : 'Importar'}</button>
        <button className="bt" onClick={aoCancelar}>Cancelar</button></div>
    </>
  );
}
