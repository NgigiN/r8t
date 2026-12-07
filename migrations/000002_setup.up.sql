-- One-time codes for first-run setup. Only a SHA-256 of each code is kept.
SET lock_timeout = '5s';

CREATE TABLE setup_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
