CREATE TABLE circle_requests (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id text NOT NULL,
  project text NOT NULL CHECK (char_length(project) BETWEEN 1 AND 160),
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX circle_requests_by_member ON circle_requests (member_id, id DESC);

CREATE TABLE circle_replies (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id integer NOT NULL REFERENCES circle_requests (id),
  is_host boolean NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX circle_replies_by_request ON circle_replies (request_id, id);

CREATE TABLE circle_session (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  starts_at timestamptz NOT NULL,
  meeting_url text NOT NULL
);
