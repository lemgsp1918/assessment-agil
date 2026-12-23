# assessment-agil

Diagnóstico de maturidade de **Product Operations**: apoia as entrevistas com os heads das 8 áreas de produto, a avaliação das 12 dimensões do roteiro e a consolidação dos resultados.

## Como usar

Requer Node.js 22 ou mais recente.

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da lógica de avaliação
npm run build    # gera a pasta dist/, publicável em qualquer hospedagem estática
```

1. **Áreas:** preencha nome, head, produtos e contexto.
2. **Entrevista:** siga os 6 blocos. As respostas são salvas enquanto você digita, e "Retomar" volta ao bloco em que parou.
3. **Avaliação:** dê a nota de cada dimensão com evidências e justificativa.
4. **Consolidação** e **Painel:** compare as áreas e exporte em Excel ou PDF.

Para conhecer a ferramenta, use **Dados > Ver com dados de exemplo**. O exemplo fica separado dos dados reais.

## Publicação

Cada mudança na `main` é testada, compilada e publicada no GitHub Pages por `.github/workflows/publicar.yml`. Em **Settings > Pages**, a opção **Source** precisa estar em **GitHub Actions**. Com "Deploy from a branch", o Pages publica o código sem compilar e o site abre em branco.

## Onde ficam os dados

Somente no navegador em que as entrevistas foram feitas (`localStorage`). Não há servidor nem login, e outro computador não vê os mesmos dados. Baixe um backup em **Dados** depois de cada entrevista. Qualquer pessoa com acesso ao navegador consegue ler as respostas.

## Organização do código

| Arquivo | Conteúdo |
|---|---|
| `src/roteiro.ts` | Perguntas, dimensões, escala e artefatos do roteiro |
| `src/logica.ts` | Nota sugerida, médias, lacunas e oportunidades |
| `src/modelo.ts`, `src/tipos.ts` | Modelo de dados e leitura de backups |
| `src/estado.tsx` | Estado, gravação e navegação |
| `src/telas/` | Uma tela por arquivo |

Documentos: [proposta](docs/PROPOSTA.md) e [sugestões de melhoria](docs/SUGESTOES.md).
