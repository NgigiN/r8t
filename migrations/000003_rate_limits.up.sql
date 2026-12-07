-- Failed sign-in and code attempts, counted per action and client network.
SET lock_timeout = '5s';

CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  failures integer NOT NULL,
  window_start timestamptz NOT NULL
);
