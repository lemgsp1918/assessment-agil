# Proposta: telas, dados e avaliação

## Telas

| Tela | Função |
|---|---|
| Painel executivo | Andamento das entrevistas, perfil de maturidade, oportunidades e exportação |
| Produtos | Cadastro de nome, head, produtos, contexto, status e data |
| Entrevista | 6 blocos e síntese. RACI na pergunta 3.11 e inventário no bloco 4 |
| Avaliação | Uma dimensão por vez, com as respostas relacionadas ao lado |
| Consolidação | Mapa de calor, lacunas, boas práticas, oportunidades, dores e expectativas |
| Relatório | Versão para imprimir ou salvar em PDF |
| Dados | Excel, backup, importação por produto e dados de exemplo |
| Entrada | Senha da coordenação ou link pessoal do head (versão Netlify) |

## Modelo de dados

```
Diagnóstico
├─ Produto: nome, head, produtos, contexto, status, data, último passo
│  ├─ Respostas   por pergunta: resposta, observação, retomar depois
│  ├─ RACI        papéis × 6 atividades (R, A, C, I ou A/R)
│  ├─ Inventário  13 artefatos: existe, local, dono, atualizado, observação
│  ├─ Avaliações  por dimensão: critérios, nota, evidências, justificativa, confirmada, histórico
│  └─ Síntese     3 dores, 1 boa prática, expectativas
└─ Ações           texto por dimensão, quando editado
```

## Lógica de avaliação

- **Escala do roteiro:** 1 inexistente ou informal; 2 existe, mas depende de pessoas; 3 definido e usado pela maioria; 4 padronizado e medido; 5 otimizado e melhorado continuamente.
- **Nota sugerida:** quatro perguntas sim/não, uma por degrau. A sugestão para no primeiro "não". A nota final é escolhida pelo avaliador.
- **Confirmação:** exige nota, evidências e justificativa. Depois disso, mudar a nota exige motivo e entra no histórico.
- **Médias:** só contam dimensões com nota. Notas não confirmadas entram na média e aparecem tracejadas no mapa.
- **Lacuna recorrente:** pelo menos 3 produtos avaliados e nota até 2 em metade deles ou mais.
- **Produto de referência:** nota 4 ou 5.

| Oportunidade | Quando |
|---|---|
| Replicar prática interna | Lacuna recorrente e existe produto de referência |
| Criar padrão comum | Lacuna recorrente sem produto de referência |
| Nivelar os produtos | Sem lacuna recorrente, mas há produtos com nota até 2 e produtos com nota 4 ou 5 |

A ordem é pela proporção de produtos com lacuna e, no empate, pela menor média. Os limites ficam em `REGRAS`, em `src/logica.ts`.
