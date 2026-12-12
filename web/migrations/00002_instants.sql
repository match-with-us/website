-- Stored bounds already include the original zone and the whole inclusive end day.
-- Retain their instants, including the chosen offset at midnight transitions.
DROP VIEW competition_schedule;
ALTER TABLE competitions
    ALTER COLUMN starts_at DROP EXPRESSION,
    ALTER COLUMN ends_at DROP EXPRESSION;
ALTER TABLE competitions
    ALTER COLUMN starts_at SET NOT NULL,
    ALTER COLUMN ends_at SET NOT NULL,
    DROP COLUMN start_date,
    DROP COLUMN start_at,
    DROP COLUMN end_date,
    DROP COLUMN end_at,
    ADD COLUMN revision integer NOT NULL DEFAULT 1,
    ADD COLUMN creation_key uuid,
    ADD COLUMN creation_hash bytea;
CREATE UNIQUE INDEX competitions_creation ON competitions (author_id, creation_key)
    WHERE creation_key IS NOT NULL;
CREATE INDEX competitions_calendar_start ON competitions (starts_at)
    WHERE withdrawn_at IS NULL AND moderated_at IS NULL;

CREATE VIEW competition_schedule AS
    SELECT id, author_id, title, summary, organizer, registration_url, notes, timezone,
           starts_at, ends_at, withdrawn_at, moderated_at, created_at, updated_at, revision,
           CASE WHEN now() < starts_at THEN 'upcoming'
                WHEN now() < ends_at THEN 'ongoing'
                ELSE 'ended' END AS status
    FROM competitions;
