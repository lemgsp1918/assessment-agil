-- Troca só os nomes padrão ("Área 4" vira "Produto 4"); nomes digitados ficam como estão.
UPDATE areas
SET dados = jsonb_set(dados, '{nome}', to_jsonb(regexp_replace(dados->>'nome', '^Área ', 'Produto '))),
    atualizado_em = now()
WHERE dados->>'nome' ~ '^Área [0-9]+$';

-- Avisa os navegadores abertos de que há dados novos.
UPDATE controle SET revisao = revisao + 1 WHERE id = 1;
