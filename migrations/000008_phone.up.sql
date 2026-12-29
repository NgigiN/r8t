-- What the owner's phone may send: sleep and screen time as suggestions,
-- offered on the day's form and never saved into a day by themselves.
SET lock_timeout = '5s';

-- At most one token, kept as a SHA-256 hash. With no row, the feature is off.
CREATE TABLE phone_token (
  only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one),
  hash bytea NOT NULL CHECK (octet_length(hash) = 32),
  made_at timestamptz NOT NULL DEFAULT now(),
  last_used timestamptz
);

-- Apart from days, because a suggestion arrives before the day has its stars.
CREATE TABLE day_suggestions (
  date date PRIMARY KEY,
  sleep_minutes smallint CHECK (sleep_minutes BETWEEN 0 AND 1440),
  screen_minutes smallint CHECK (screen_minutes BETWEEN 0 AND 1440),
  received_at timestamptz NOT NULL DEFAULT now(),
  CHECK (sleep_minutes IS NOT NULL OR screen_minutes IS NOT NULL)
);
