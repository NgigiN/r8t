-- One entry per calendar date, with its good things, workouts and tags.
SET lock_timeout = '5s';

CREATE TABLE days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 10),
  energy smallint CHECK (energy BETWEEN 1 AND 5),
  sleep_minutes smallint CHECK (sleep_minutes BETWEEN 0 AND 1440),
  weight_kg numeric(4, 1) CHECK (weight_kg BETWEEN 20 AND 400),
  work_progress smallint CHECK (work_progress BETWEEN 1 AND 5),
  work_setback boolean,
  work_blocker text CHECK (char_length(work_blocker) <= 500),
  best_moment text CHECK (char_length(best_moment) <= 5000),
  did text CHECK (char_length(did) <= 5000),
  better text CHECK (char_length(better) <= 5000),
  -- Counts saves, so a form opened before the last one cannot overwrite it.
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE good_things (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL REFERENCES days ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  what text NOT NULL CHECK (char_length(what) BETWEEN 1 AND 200),
  why text CHECK (char_length(why) <= 500),
  UNIQUE (day_id, position)
);

-- position keeps the order the owner entered them in.
CREATE TABLE workouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL REFERENCES days ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 10),
  kind text NOT NULL CHECK (char_length(kind) BETWEEN 1 AND 40),
  minutes smallint NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  UNIQUE (day_id, position)
);

-- Tags outlive the days that used them: they are suggestions.
CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40)
);
CREATE UNIQUE INDEX tags_name_lower ON tags (lower(name));

CREATE TABLE day_tags (
  day_id uuid NOT NULL REFERENCES days ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags ON DELETE CASCADE,
  PRIMARY KEY (day_id, tag_id)
);
CREATE INDEX day_tags_tag ON day_tags (tag_id);
