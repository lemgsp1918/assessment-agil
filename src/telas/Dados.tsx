import { useState } from 'react';
import { Confirmar } from '../componentes';
import { useEstado } from '../estado';
import { exportarBackup, exportarExcel } from '../exportar';
import { lerDiagnostico, novoDiagnostico } from '../modelo';
import type { Diagnostico } from '../tipos';

export function Dados() {
  const { dados, exemplo, mudar, usarExemplo } = useEstado();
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
      <p className="aviso">As entrevistas ficam salvas somente neste navegador. Limpar os dados do navegador apaga tudo: baixe um backup depois de cada entrevista.</p>
      {msg && <p className={`aviso ${msg.ruim ? 'ruim' : 'bom'}`} role="status">{msg.texto}</p>}
      <div className="duas">
        <section className="cartao"><h2>Exportar resultados</h2><p>Planilha com mapa de calor, avaliações, sínteses, respostas, RACI, inventário e oportunidades.</p>
          <div className="acoes"><button className="bt pri" onClick={excel}>Exportar Excel</button><a className="bt" href="#/relatorio">Relatório em PDF</a></div></section>
        <section className="cartao"><h2>Backup</h2><p>Guarda tudo em um arquivo, para restaurar aqui ou em outro computador.</p>
          <div className="acoes"><button className="bt pri" onClick={() => exportarBackup(dados, exemplo)}>Baixar backup</button>
            {!exemplo && <label className="bt arquivo">Restaurar backup<input type="file" accept=".json,application/json" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ''; }} /></label>}</div></section>
        <section className="cartao"><h2>Dados de exemplo</h2><p>{exemplo ? 'Você está vendo dados fictícios. Seus dados reais continuam guardados.' : 'Veja a ferramenta com áreas fictícias, sem alterar os seus dados.'}</p>
          <button className="bt" onClick={() => usarExemplo(!exemplo)}>{exemplo ? 'Voltar aos meus dados' : 'Ver com dados de exemplo'}</button></section>
        {!exemplo && <section className="cartao"><h2>Recomeçar</h2><p>Apaga todas as áreas e volta às 8 áreas em branco.</p><button className="bt perigo" onClick={() => setApagar(true)}>Apagar tudo</button></section>}
      </div>
      <Confirmar titulo="Restaurar este backup?" acao="Restaurar backup" aberta={!!novo} aoFechar={() => setNovo(null)}
        texto={`O backup tem ${novo?.areas.length ?? 0} áreas e substitui todos os dados atuais.`}
        aoConfirmar={() => { const n = novo!; mudar(() => n); setMsg({ ruim: false, texto: 'Backup restaurado.' }); }} />
      <Confirmar titulo="Apagar todos os dados?" acao="Apagar tudo" aberta={apagar} aoFechar={() => setApagar(false)}
        texto="Todas as entrevistas e notas serão apagadas. Sem um backup, não é possível recuperar."
        aoConfirmar={() => { mudar(novoDiagnostico); setMsg({ ruim: false, texto: 'Dados apagados.' }); }} />
    </>
  );
}
