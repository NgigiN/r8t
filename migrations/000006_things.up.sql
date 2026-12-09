-- Things rated on a date: movies, meals, hotel stays, experiences. A kind's
-- own fields and scores live in details, checked against the kind in the app.
SET lock_timeout = '5s';

CREATE TABLE things (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind ~ '^[a-z][a-z0-9-]{0,29}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  date date NOT NULL,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 10),
  why text CHECK (char_length(why) <= 5000),
  again boolean,
  -- Whole minor units of currency, an ISO 4217 code.
  cost_minor integer CHECK (cost_minor >= 0),
  currency text CHECK (currency ~ '^[A-Z]{3}$'),
  details jsonb NOT NULL DEFAULT '{"fields": {}, "scores": {}}' CHECK (jsonb_typeof(details) = 'object'),
  -- Counts saves, so a form opened before the last one cannot overwrite it.
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((cost_minor IS NULL) = (currency IS NULL))
);

-- Things are not children of days: deleting a day keeps the things of its date.
CREATE INDEX things_date ON things (date);
CREATE INDEX things_kind_date ON things (kind, date DESC);

CREATE TABLE thing_tags (
  thing_id uuid NOT NULL REFERENCES things ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags ON DELETE CASCADE,
  PRIMARY KEY (thing_id, tag_id)
);
CREATE INDEX thing_tags_tag ON thing_tags (tag_id);
