-- Failed sign-in and code attempts, counted per action and client network.
SET lock_timeout = '5s';

CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  failures integer NOT NULL,
  window_start timestamptz NOT NULL
);

-- Ended windows are deleted by their start time.
CREATE INDEX rate_limits_window_start ON rate_limits (window_start);
