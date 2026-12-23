-- Pessoa tem identificador próprio: nomes iguais não significam a mesma pessoa.
CREATE TABLE pessoas (
  id text PRIMARY KEY,
  nome text NOT NULL CHECK (nome <> ''),
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE squads (
  id text PRIMARY KEY,
  area_id text NOT NULL REFERENCES areas (id) ON DELETE CASCADE,
  ordem serial NOT NULL,
  nome text NOT NULL CHECK (nome <> ''),
  descricao text NOT NULL DEFAULT '',
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX squads_area_idx ON squads (area_id);

-- Os papéis válidos ficam em PAPEIS_SQUAD, de src/tipos.ts.
CREATE TABLE squad_integrantes (
  squad_id text NOT NULL REFERENCES squads (id) ON DELETE CASCADE,
  pessoa_id text NOT NULL REFERENCES pessoas (id),
  papel text NOT NULL,
  posicao integer NOT NULL,
  PRIMARY KEY (squad_id, pessoa_id, papel)
);
CREATE INDEX squad_integrantes_pessoa_idx ON squad_integrantes (pessoa_id);
