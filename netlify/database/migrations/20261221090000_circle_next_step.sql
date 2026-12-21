ALTER TABLE circle_requests
  ADD COLUMN next_step text CHECK (char_length(next_step) BETWEEN 1 AND 300),
  ADD COLUMN next_step_by date,
  ADD COLUMN next_step_done boolean NOT NULL DEFAULT false;
