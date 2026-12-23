# assessment-agil

Diagnóstico de maturidade de **Product Operations**: apoia as entrevistas com os heads dos 8 produtos, a avaliação das 12 dimensões do roteiro e a consolidação dos resultados.

## Como usar

Requer Node.js 22 ou mais recente.

```bash
npm install
npm run dev:servidor   # versão compartilhada, com API e banco em memória (porta 5180)
npm run dev            # só as telas, salvando no navegador (porta 5173)
npm test               # testes da avaliação, das permissões e da gravação
npm run build          # gera a pasta dist/
```

Em `dev:servidor`, a senha local é `senha-local-de-teste` e os dados somem ao parar.

1. **Produtos:** preencha nome, head, produtos e contexto.
2. **Entrevista:** siga os 6 blocos. As respostas são salvas enquanto você digita, e "Retomar" volta ao bloco em que parou.
3. **Avaliação:** dê a nota de cada dimensão com evidências e justificativa.
4. **Squads:** cadastre as squads do produto, com pessoas e papéis, e veja o organograma. Quem atua em mais de uma squad recebe o selo "Recurso compartilhado".
5. **Consolidação** e **Painel:** compare os produtos e exporte em Excel ou PDF.

Para conhecer a ferramenta, use **Dados > Ver com dados de exemplo**. O exemplo fica separado dos dados reais.

## Publicação no Netlify

A versão compartilhada usa Netlify Functions e Netlify Database (Postgres). O banco exige um plano do Netlify baseado em créditos e consome créditos enquanto está ativo.

1. No Netlify, crie um projeto **novo** a partir deste repositório. O `netlify.toml` já traz o comando e a pasta.
2. Antes do primeiro deploy, crie a variável de ambiente `SENHA_COORDENACAO` com uma senha longa e aleatória (mínimo de 16 caracteres). Ela nunca deve ir para o repositório.
3. Faça o deploy. O banco é criado e as migrações de `netlify/database/migrations` são aplicadas nessa hora.
4. Entre com a senha e, no **Cadastro** de cada produto, gere o link do head.

Trocar a senha não encerra as sessões da coordenação já abertas, que duram até 7 dias.

**Desligue os Deploy Previews** enquanto o repositório for público: cada preview recebe uma cópia do banco de produção.

### Desativar o site antigo

A primeira versão foi publicada no GitHub Pages e salva só no navegador. Ela não é mais atualizada. Para tirá-la do ar, despublique em **Settings > Pages** do GitHub.

## Quem vê o quê

| | Coordenação | Head |
|---|---|---|
| Entrada | Senha | Link pessoal, sem senha |
| Produtos | Todos | Só o próprio |
| Respostas, RACI, inventário e síntese | Vê e edita | Vê e edita |
| Squads | Vê e edita todas | Vê e edita só as do próprio produto |
| Observações, notas e avaliação | Vê e edita | Não vê |
| Consolidação, painel e ações | Vê e edita | Não vê |

As permissões são aplicadas no servidor. Quem tiver o link do head entra no produto; se ele vazar, gere outro ou revogue no Cadastro. O banco guarda só o hash dos links e das sessões.

O head não vê squads nem pessoas de outros produtos, então a contagem de recursos compartilhados dele considera só o próprio produto. Corrigir o nome de uma pessoa, que vale para todas as squads, é da coordenação.

As alterações são enviadas por campo. Duas pessoas podem preencher campos diferentes do mesmo produto; no mesmo campo, vale a última gravação. Sem conexão, o que foi digitado fica no navegador e é enviado quando a rede volta.

## Organização do código

| Arquivo | Conteúdo |
|---|---|
| `src/roteiro.ts` | Perguntas, dimensões, escala e artefatos do roteiro |
| `src/logica.ts` | Nota sugerida, médias, lacunas e oportunidades |
| `src/squads.ts` | Níveis do organograma e recursos compartilhados |
| `src/modelo.ts`, `src/tipos.ts` | Modelo de dados e leitura de backups |
| `src/estado.tsx` | Estado e gravação só no navegador, navegação |
| `src/servidor.tsx` | Entrada, estado e gravação no servidor |
| `src/sync.ts` | Alterações por campo e permissões |
| `servidor/` | API, testes e ambiente local |
| `netlify/` | Funções e migrações do banco |
| `src/telas/` | Uma tela por arquivo |

Documentos: [proposta](docs/PROPOSTA.md) e [sugestões de melhoria](docs/SUGESTOES.md).
