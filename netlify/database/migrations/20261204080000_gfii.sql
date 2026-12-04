CREATE TABLE applications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
  intent text NOT NULL CHECK (char_length(intent) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by text,
  identity_id text UNIQUE
);

CREATE TABLE profiles (
  identity_id text PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  statement text NOT NULL CHECK (char_length(statement) BETWEEN 1 AND 2000),
  focus text NOT NULL CHECK (char_length(focus) BETWEEN 1 AND 160)
);

CREATE TABLE categories (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE threads (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category integer NOT NULL REFERENCES categories,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  author text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE posts (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread integer NOT NULL REFERENCES threads,
  author text NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX threads_by_category ON threads (category, id DESC);
CREATE INDEX posts_by_thread ON posts (thread, id);
CREATE INDEX applications_pending ON applications (id) WHERE status = 'pending';

INSERT INTO categories (name) VALUES ('General'), ('Projects'), ('Questions and feedback');
