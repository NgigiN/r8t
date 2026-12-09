-- The owner's notes on a week, month or year. Review figures are computed
-- from days and things on each request, so only the notes are stored.
SET lock_timeout = '5s';

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period text NOT NULL CHECK (period IN ('week', 'month', 'year')),
  -- The first day of the period: a Monday, the 1st, or 1 January.
  starts_on date NOT NULL,
  notes text CHECK (char_length(notes) BETWEEN 1 AND 10000),
  -- Counts saves, so a form opened before the last one cannot overwrite it.
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period, starts_on),
  CHECK (period <> 'week' OR extract(isodow FROM starts_on) = 1),
  CHECK (period <> 'month' OR extract(day FROM starts_on) = 1),
  CHECK (period <> 'year' OR (extract(month FROM starts_on) = 1 AND extract(day FROM starts_on) = 1))
);
