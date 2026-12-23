import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Campo, Confirmar, Janela, useDica } from '../componentes';
import { useEstado } from '../estado';
import { ajustarSquads, LIMITE_DESCRICAO, LIMITE_INTEGRANTES, LIMITE_NOME, novoId } from '../modelo';
import { compartilhadosNaSquad, emLinhas, mesmoNome, niveis, nomePapel, pessoasDaSquad, vinculosPorPessoa, type Grupo, type Vinculo } from '../squads';
import { PAPEIS_SQUAD, type Area, type Integrante, type PapelSquad, type Pessoa, type Squad } from '../tipos';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const papeisDe = (v: Vinculo) => v.papeis.map(nomePapel).join(' e ');

export function Squads({ area, item, acao }: { area: Area; item?: string; acao?: string }) {
  const { dados, mudar, papel } = useEstado();
  const [excluir, setExcluir] = useState<Squad | null>(null);
  const base = `#/areas/${area.id}/squads`;
  const squads = dados.squads.filter((s) => s.areaId === area.id);
  const atual = squads.find((s) => s.id === item);
  if (item === 'nova') return <Formulario key={area.id} area={area} />;
  if (atual && acao === 'editar') return <Formulario key={atual.id} area={area} squad={atual} />;
  const vinculos = vinculosPorPessoa(dados);
  // Sem squad na rota, o organograma abre na primeira.
  const vista = atual ?? squads[0];
  return (
    <>
      <div className="topo">
        <nav className="abas" aria-label="Visualização das squads">
          <a href={base} aria-current={!item ? 'page' : undefined}>Lista de Squads</a>
          {vista && <a href={`${base}/${vista.id}`} aria-current={atual ? 'page' : undefined}>Organograma</a>}
        </nav>
        <a className="bt pri" href={`${base}/nova`}>Nova Squad</a>
      </div>
      {item && !atual && <p className="aviso">Esta squad não existe mais. Escolha outra na lista.</p>}
      {atual ? <Detalhes squad={atual} squads={squads} area={area} vinculos={vinculos} aoExcluir={() => setExcluir(atual)} />
        : squads.length ? (
          <div className="cartao rola">
            <table className="lista">
              <thead><tr><th>Squad</th><th>Integrantes</th><th>Recursos compartilhados</th><th /></tr></thead>
              <tbody>{squads.map((s) => {
                const n = compartilhadosNaSquad(s, vinculos);
                return (
                  <tr key={s.id}>
                    <td className="squad-nome"><a href={`${base}/${s.id}`}><b>{s.nome}</b></a>{s.descricao && <small className="trecho">{s.descricao}</small>}</td>
                    <td className="num">{pessoasDaSquad(s).length}</td>
                    <td className="num">{n ? <span className="selo selo-compartilhado">{n}</span> : 0}</td>
                    <td className="fim">
                      <a className="bt" href={`${base}/${s.id}`} aria-label={`Ver detalhes de ${s.nome}`}>Ver detalhes</a>
                      <a className="bt" href={`${base}/${s.id}/editar`} aria-label={`Editar ${s.nome}`}>Editar</a>
                      <button className="bt perigo" aria-label={`Excluir ${s.nome}`} onClick={() => setExcluir(s)}>Excluir</button>
                    </td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
        ) : <p className="vazio">Nenhuma squad cadastrada neste produto. Crie a primeira para montar o organograma.</p>}
      {papel === 'head' && squads.length > 0 && <p className="ajuda">Os recursos compartilhados consideram só as squads deste produto.</p>}
      <Confirmar titulo={`Excluir ${excluir?.nome ?? 'squad'}?`} acao="Excluir squad" aberta={!!excluir} aoFechar={() => setExcluir(null)}
        texto="A squad e os vínculos dos integrantes com ela serão apagados. As outras squads dessas pessoas não mudam. Não é possível desfazer."
        aoConfirmar={() => {
          const id = excluir!.id;
          mudar((d) => ajustarSquads({ ...d, squads: d.squads.filter((s) => s.id !== id) }));
          location.hash = base;
        }} />
    </>
  );
}

function Detalhes({ squad, squads, area, vinculos, aoExcluir }: {
  squad: Squad; squads: Squad[]; area: Area; vinculos: Map<string, Vinculo[]>; aoExcluir: () => void;
}) {
  const { dados } = useEstado();
  const base = `#/areas/${area.id}/squads`;
  const total = pessoasDaSquad(squad).length;
  const n = compartilhadosNaSquad(squad, vinculos);
  return (
    <section className="cartao">
      <div className="topo">
        <div className="squad-titulo">
          <h2>{squad.nome}</h2>
          <p className="ajuda">{area.nome || 'Produto sem nome'} · {plural(total, 'integrante', 'integrantes')} · {plural(n, 'recurso compartilhado', 'recursos compartilhados')}</p>
        </div>
        <div className="acoes">
          {squads.length > 1 && <select className="squad-escolha" aria-label="Squad exibida" value={squad.id} onChange={(e) => { location.hash = `${base}/${e.target.value}`; }}>
            {squads.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>}
          <a className="bt" href={`${base}/${squad.id}/editar`}>Editar</a>
          <button className="bt perigo" onClick={aoExcluir}>Excluir</button>
        </div>
      </div>
      {squad.descricao && <p className="squad-descricao">{squad.descricao}</p>}
      {total ? <Organograma key={squad.id} squad={squad} pessoas={dados.pessoas} vinculos={vinculos} />
        : <p className="vazio">Esta squad ainda não tem integrantes. Edite a squad para adicionar pessoas.</p>}
    </section>
  );
}

const LARGURA_CARTAO = 176;
const VAO = 16;
const MARGEM = 20;

function Organograma({ squad, pessoas, vinculos }: { squad: Squad; pessoas: Pessoa[]; vinculos: Map<string, Vinculo[]> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [colunas, setColunas] = useState(4);
  const [aberta, setAberta] = useState<Pessoa | null>(null);
  const { mostrar, dica } = useDica();
  // As linhas de ligação dependem de quantos cartões cabem lado a lado.
  useLayoutEffect(() => {
    const el = ref.current!;
    const medir = () => setColunas(Math.max(1, Math.floor((el.clientWidth - 2 * MARGEM + VAO) / (LARGURA_CARTAO + VAO))));
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const lista = niveis(squad, pessoas);
  const cartao = (p: Pessoa, { papel }: Grupo) => {
    const v = vinculos.get(p.id) ?? [];
    return (
      <li key={p.id} className={`org-cartao ${v.length > 1 ? 'compartilhado' : ''}`}>
        <small>{nomePapel(papel)}</small><b>{p.nome}</b>
        {v.length > 1 && <button className="selo selo-compartilhado" onClick={() => setAberta(p)} {...mostrar(<ResumoVinculos vinculos={v} />)}>
          {`Recurso compartilhado ·\u00a0${v.length}\u00a0Squads`}</button>}
      </li>);
  };
  return (
    <div className="org" ref={ref}>
      {lista.map((grupos, i) => {
        const linhas = emLinhas(grupos, colunas);
        const n = linhas[0].length;
        return (
          <div key={grupos[0].papel} style={{ '--n': n } as CSSProperties}
            className={`org-nivel ${i > 0 ? 'ligado' : ''} ${i < lista.length - 1 ? 'segue' : ''} ${linhas.length > 1 ? 'varias' : ''}`}>
            {linhas.map((l) => (
              <div key={l[0].papel} className="org-linha" style={{ '--k': l.length } as CSSProperties}>
                {l.map((g) => <div key={g.papel} className="org-grupo"><ul aria-label={nomePapel(g.papel)}>{g.pessoas.map((p) => cartao(p, g))}</ul></div>)}
              </div>))}
          </div>);
      })}
      {dica}
      <Janela titulo={aberta ? `${aberta.nome}: recurso compartilhado` : ''} aberta={!!aberta} aoFechar={() => setAberta(null)}>
        {aberta && <Vinculos vinculos={vinculos.get(aberta.id) ?? []} aoFechar={() => setAberta(null)} />}
      </Janela>
    </div>
  );
}

const NA_DICA = 3;
function ResumoVinculos({ vinculos }: { vinculos: Vinculo[] }) {
  const resto = vinculos.length - NA_DICA;
  return (
    <>
      <b>Atua em {vinculos.length} Squads</b>
      {vinculos.slice(0, NA_DICA).map((v) => <div key={v.squad.id}>{v.squad.nome}: {papeisDe(v)} ({v.area.nome || 'Produto sem nome'})</div>)}
      {resto > 0 && <div>e mais {resto}. Clique para ver todas.</div>}
    </>
  );
}

function Vinculos({ vinculos, aoFechar }: { vinculos: Vinculo[]; aoFechar: () => void }) {
  return (
    <>
      <p>Atua em {plural(vinculos.length, 'Squad', 'Squads')}.</p>
      <div className="rola">
        <table className="lista">
          <thead><tr><th>Squad</th><th>Papel</th><th>Produto</th></tr></thead>
          <tbody>{vinculos.map((v) => (
            <tr key={v.squad.id}><td><a href={`#/areas/${v.area.id}/squads/${v.squad.id}`} onClick={aoFechar}>{v.squad.nome}</a></td><td>{papeisDe(v)}</td><td>{v.area.nome || 'Produto sem nome'}</td></tr>))}</tbody>
        </table>
      </div>
      <div className="acoes"><button className="bt" onClick={aoFechar}>Fechar</button></div>
    </>
  );
}

const NOVA = '+';
/** `nova` e `corrigindo` mostram o campo de nome; nos outros casos a pessoa vem do cadastro. */
interface Linha { chave: string; pessoaId: string; nome: string; nova: boolean; corrigindo: boolean; papel: PapelSquad | '' }
const linhaVazia = (): Linha => ({ chave: novoId(), pessoaId: '', nome: '', nova: false, corrigindo: false, papel: '' });

function Formulario({ area, squad }: { area: Area; squad?: Squad }) {
  const { dados, mudar, papel } = useEstado();
  const nomeDe = (id: string) => dados.pessoas.find((p) => p.id === id)?.nome ?? '';
  // O que estava na tela ao abrir: só o que for alterado aqui é gravado.
  const [inicial] = useState(() => ({ nome: squad?.nome ?? '', descricao: squad?.descricao ?? '', integrantes: squad?.integrantes ?? [] }));
  const [nome, setNome] = useState(inicial.nome);
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [linhas, setLinhas] = useState<Linha[]>(() => (squad
    ? squad.integrantes.map((i) => ({ ...linhaVazia(), pessoaId: i.pessoaId, nome: nomeDe(i.pessoaId), papel: i.papel })) : [linhaVazia()]));
  const [erro, setErro] = useState('');
  const base = `#/areas/${area.id}/squads`;
  const alterado = useRef(false);
  useEffect(() => {
    const aoSair = (e: BeforeUnloadEvent) => { if (alterado.current) e.preventDefault(); };
    addEventListener('beforeunload', aoSair);
    return () => removeEventListener('beforeunload', aoSair);
  }, []);

  const set = (chave: string, p: Partial<Linha>) => {
    alterado.current = true;
    setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, ...p } : x)));
  };
  // Cadastradas e digitadas agora: a mesma pessoa nova pode ter dois papéis.
  const vinculos = vinculosPorPessoa(dados);
  const conhecidas = new Map<string, string>(linhas.filter((l) => l.pessoaId && l.nome.trim()).map((l) => [l.pessoaId, l.nome.trim()]));
  for (const p of dados.pessoas) conhecidas.set(p.id, p.nome);
  for (const l of linhas) if ((l.nova || l.corrigindo) && l.nome.trim()) conhecidas.set(l.pessoaId, l.nome.trim());
  const opcoes = [...conhecidas].map(([id, n]) => {
    const [v, ...resto] = vinculos.get(id) ?? [];
    // O contexto diferencia pessoas de mesmo nome.
    return { id, nome: n, contexto: v ? `${papeisDe(v)} em ${v.squad.nome}, ${v.area.nome || 'produto sem nome'}${resto.length ? ` e mais ${resto.length}` : ''}` : 'nova nesta squad' };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const escolher = (l: Linha, valor: string) => set(l.chave, valor === NOVA
    ? { pessoaId: novoId(), nome: '', nova: true, corrigindo: false }
    : { pessoaId: valor, nome: conhecidas.get(valor) ?? '', nova: false, corrigindo: false });

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const usadas = linhas.filter((l) => l.pessoaId || l.papel);
    const integrantes = usadas.map((l): Integrante => ({ pessoaId: l.pessoaId, papel: l.papel as PapelSquad }));
    const problema = !nome.trim() ? 'Informe o nome da squad.'
      : usadas.some((l) => !l.pessoaId || !conhecidas.get(l.pessoaId) || ((l.nova || l.corrigindo) && !l.nome.trim())) ? 'Informe a pessoa em todas as linhas de integrantes.'
        : usadas.some((l) => !l.papel) ? 'Escolha o papel de cada integrante.'
          : new Set(integrantes.map((i) => `${i.pessoaId} ${i.papel}`)).size !== integrantes.length ? 'A mesma pessoa aparece duas vezes com o mesmo papel. Remova uma das linhas.'
            : integrantes.length > LIMITE_INTEGRANTES ? `O limite é de ${LIMITE_INTEGRANTES} integrantes por squad.` : '';
    setErro(problema);
    if (problema) return;
    const id = squad?.id ?? novoId();
    const novo = { nome: nome.trim(), descricao: descricao.trim(), integrantes };
    const mudou = {
      ...(novo.nome !== inicial.nome && { nome: novo.nome }),
      ...(novo.descricao !== inicial.descricao && { descricao: novo.descricao }),
      ...(JSON.stringify(integrantes) !== JSON.stringify(inicial.integrantes) && { integrantes }),
    };
    const corrigidas = new Map(usadas.filter((l) => l.corrigindo).map((l) => [l.pessoaId, l.nome.trim()]));
    mudar((d) => {
      const ja = new Set(d.pessoas.map((p) => p.id));
      const novas = [...new Set(integrantes.map((i) => i.pessoaId))].filter((p) => !ja.has(p)).map((p) => ({ id: p, nome: conhecidas.get(p)! }));
      return ajustarSquads({
        ...d, pessoas: [...d.pessoas.map((p) => (corrigidas.has(p.id) ? { ...p, nome: corrigidas.get(p.id)! } : p)), ...novas],
        squads: squad ? d.squads.map((s) => (s.id === id ? { ...s, ...mudou } : s)) : [...d.squads, { id, areaId: area.id, ...novo }],
      });
    });
    alterado.current = false;
    location.hash = `${base}/${id}`;
  };

  return (
    <form className="cartao estreito" noValidate onSubmit={salvar} onChange={() => { alterado.current = true; }}>
      <h2>{squad ? `Editar ${squad.nome}` : 'Nova Squad'}</h2>
      <div className="duas">
        <Campo rotulo="Nome da Squad"><input required maxLength={LIMITE_NOME} value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo="Produto vinculado"><input disabled value={area.nome || 'Produto sem nome'} /></Campo>
      </div>
      <Campo rotulo="Descrição ou objetivo (opcional)"><textarea rows={3} maxLength={LIMITE_DESCRICAO} value={descricao} onChange={(e) => setDescricao(e.target.value)} /></Campo>
      <fieldset className="integrantes">
        <legend>Integrantes e papéis</legend>
        <p className="ajuda">Selecione quem já está cadastrado para reconhecer recursos compartilhados. Use “Nova pessoa” só para quem ainda não aparece na lista.</p>
        {linhas.map((l, i) => {
          const parecida = l.nova ? opcoes.filter((o) => o.id !== l.pessoaId && mesmoNome(o.nome, l.nome)) : [];
          const cadastrada = dados.pessoas.some((p) => p.id === l.pessoaId);
          return (
            <div key={l.chave} className="integrante" role="group" aria-label={`Integrante ${i + 1}`}>
              <div className="integrante-pessoa">
                <select aria-label={`Pessoa do integrante ${i + 1}`} value={l.nova ? NOVA : l.pessoaId} onChange={(e) => escolher(l, e.target.value)}>
                  <option value="">Selecione a pessoa</option>
                  <option value={NOVA}>+ Nova pessoa</option>
                  {opcoes.filter((o) => !l.nova || o.id !== l.pessoaId).map((o) => <option key={o.id} value={o.id}>{o.nome} ({o.contexto})</option>)}
                </select>
                {(l.nova || l.corrigindo) && <input autoFocus maxLength={LIMITE_NOME} placeholder="Nome da pessoa" aria-label={`Nome do integrante ${i + 1}`} value={l.nome} onChange={(e) => set(l.chave, { nome: e.target.value })} />}
                {l.corrigindo && <small>O nome muda em todas as squads desta pessoa.</small>}
                {!l.nova && !l.corrigindo && cadastrada && papel === 'coordenacao' && <button type="button" className="link" onClick={() => set(l.chave, { corrigindo: true })}>Corrigir nome</button>}
                {parecida.map((o) => <small key={o.id}>Já existe {o.nome} ({o.contexto}). <button type="button" className="link" onClick={() => escolher(l, o.id)}>É a mesma pessoa</button></small>)}
              </div>
              <select aria-label={`Papel do integrante ${i + 1}`} value={l.papel} onChange={(e) => set(l.chave, { papel: e.target.value as PapelSquad | '' })}>
                <option value="">Selecione o papel</option>
                {PAPEIS_SQUAD.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
              <button type="button" className="bt" aria-label={`Remover integrante ${i + 1}${l.nome ? `, ${l.nome}` : ''}`}
                onClick={() => { alterado.current = true; setLinhas((x) => x.filter((y) => y.chave !== l.chave)); }}>Remover</button>
            </div>);
        })}
        <button type="button" className="bt" onClick={() => setLinhas((l) => [...l, linhaVazia()])}>Adicionar pessoa</button>
      </fieldset>
      {erro && <p className="aviso ruim" role="alert">{erro}</p>}
      <div className="acoes">
        <button className="bt pri">Salvar Squad</button>
        <a className="bt" href={squad ? `${base}/${squad.id}` : base}>Cancelar</a>
      </div>
    </form>
  );
}
