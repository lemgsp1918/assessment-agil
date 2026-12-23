-- Uma linha por área; o conteúdo segue o tipo Area de src/tipos.ts.
CREATE TABLE areas (
  id text PRIMARY KEY,
  ordem serial NOT NULL,
  dados jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Linha única: revisão global (também serializa as gravações) e textos das ações.
CREATE TABLE controle (
  id integer PRIMARY KEY CHECK (id = 1),
  revisao bigint NOT NULL DEFAULT 1,
  acoes jsonb NOT NULL DEFAULT '{}'
);

-- Link pessoal de cada head. Só o hash é guardado.
CREATE TABLE acessos (
  area_id text PRIMARY KEY REFERENCES areas (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  criado_em timestamptz NOT NULL DEFAULT now(),
  ultimo_uso timestamptz
);

CREATE TABLE sessoes (
  token_hash text PRIMARY KEY,
  papel text NOT NULL CHECK (papel IN ('coordenacao', 'head')),
  area_id text REFERENCES areas (id) ON DELETE CASCADE,
  expira_em timestamptz NOT NULL,
  CHECK ((papel = 'head') = (area_id IS NOT NULL))
);
CREATE INDEX sessoes_area_idx ON sessoes (area_id);

INSERT INTO controle (id) VALUES (1);
INSERT INTO areas (id, dados)
SELECT 'area-' || n, jsonb_build_object('id', 'area-' || n, 'nome', 'Área ' || n)
FROM generate_series(1, 8) AS n ORDER BY n;
