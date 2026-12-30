CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login text NOT NULL CHECK (login = lower(login) AND length(login) BETWEEN 2 AND 40),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (login)
);

-- Nur der Hash des Sitzungsschlüssels liegt in der Datenbank.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- state ist der geprüfte Fall. Die übrigen Spalten leitet der Server daraus ab, sie dienen der Auswertung.
CREATE TABLE cases (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id uuid NOT NULL,
  at timestamptz NOT NULL,
  demo boolean NOT NULL,
  ai text NOT NULL,
  state jsonb NOT NULL,
  motor text NOT NULL,
  gen text NOT NULL,
  level text NOT NULL CHECK (level IN ('stop', 'warn', 'unknown', 'ok', 'none')),
  top_cause text,
  codes text[] NOT NULL,
  rules_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
CREATE INDEX cases_recent ON cases (user_id, at DESC);
CREATE INDEX cases_motor_cause ON cases (motor, top_cause) WHERE NOT demo;
CREATE INDEX cases_codes ON cases USING gin (codes) WHERE NOT demo;
