DROP VIEW competition_schedule;

-- Every pre-upgrade listing has been published at least once, including withdrawn ones.
ALTER TABLE competitions
    ADD COLUMN published boolean NOT NULL DEFAULT true,
    ADD COLUMN ever_published boolean NOT NULL DEFAULT true,
    ADD COLUMN review text NOT NULL DEFAULT '',
    ADD COLUMN registration_starts_at timestamptz,
    ADD COLUMN registration_ends_at timestamptz,
    ADD COLUMN manual_status text CHECK (manual_status IN ('upcoming','registration','ongoing','ended')),
    ALTER COLUMN title DROP NOT NULL,
    ALTER COLUMN organizer DROP NOT NULL,
    ALTER COLUMN summary DROP NOT NULL,
    ALTER COLUMN starts_at DROP NOT NULL,
    ALTER COLUMN ends_at DROP NOT NULL,
    ADD CHECK (registration_starts_at < registration_ends_at),
    ADD CHECK (NOT published OR (
        ever_published AND review = '' AND title IS NOT NULL AND organizer IS NOT NULL AND summary IS NOT NULL
        AND (manual_status IS NOT NULL OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND
            (registration_starts_at IS NULL) = (registration_ends_at IS NULL)))
    ));
UPDATE competitions SET published = false WHERE withdrawn_at IS NOT NULL;

-- Receipts survive removal so that delayed retries cannot re-create deleted competitions.
CREATE TABLE competition_receipts (
    author_id uuid NOT NULL REFERENCES users,
    channel text NOT NULL CHECK (channel IN ('web','mcp')),
    retry_key uuid NOT NULL,
    payload_hash bytea NOT NULL,
    competition_ids uuid[] NOT NULL CHECK (cardinality(competition_ids) BETWEEN 1 AND 10),
    PRIMARY KEY (author_id, channel, retry_key)
);
INSERT INTO competition_receipts (author_id, channel, retry_key, payload_hash, competition_ids)
    SELECT author_id, 'web', creation_key, creation_hash, ARRAY[id]
    FROM competitions WHERE creation_key IS NOT NULL AND creation_hash IS NOT NULL;
ALTER TABLE competitions DROP COLUMN withdrawn_at, DROP COLUMN creation_key, DROP COLUMN creation_hash;

ALTER TABLE competition_sources ALTER COLUMN url DROP NOT NULL,
    ADD CHECK (url IS NOT NULL OR length(trim(label)) > 0);

CREATE TABLE competition_hashtags (
    competition_id uuid NOT NULL REFERENCES competitions ON DELETE CASCADE,
    key text COLLATE "C" NOT NULL,
    label text NOT NULL CHECK (length(label) BETWEEN 1 AND 40),
    position integer NOT NULL,
    PRIMARY KEY (competition_id, key)
);
CREATE INDEX competition_hashtags_lookup ON competition_hashtags (key, competition_id);
CREATE INDEX competitions_author_state ON competitions (author_id, published);
CREATE INDEX competitions_visible_schedule ON competitions (ends_at, starts_at)
    WHERE published AND moderated_at IS NULL;
CREATE INDEX competitions_calendar_start ON competitions (starts_at)
    WHERE published AND moderated_at IS NULL;
CREATE INDEX competitions_registration_open ON competitions (registration_starts_at)
    WHERE published AND moderated_at IS NULL AND registration_starts_at IS NOT NULL;
CREATE INDEX competitions_registration_close ON competitions (registration_ends_at)
    WHERE published AND moderated_at IS NULL AND registration_ends_at IS NOT NULL;

UPDATE tags SET position = position + 1 WHERE dimension = 'status' AND position >= 2;
INSERT INTO tags VALUES ('status','registration','报名中','Registration open',2);

CREATE VIEW competition_schedule AS
    SELECT c.*,
        CASE
            WHEN ends_at <= now() THEN 'ended'
            WHEN starts_at <= now() AND now() < ends_at THEN 'ongoing'
            WHEN registration_starts_at <= now() AND now() < registration_ends_at THEN 'registration'
            WHEN manual_status = 'registration' AND registration_ends_at <= now() THEN 'upcoming'
            WHEN manual_status IS NOT NULL THEN manual_status
            WHEN starts_at > now() THEN 'upcoming'
        END AS status,
        least(CASE WHEN registration_starts_at > now() THEN registration_starts_at END,
              CASE WHEN registration_ends_at > now() THEN registration_ends_at END,
              CASE WHEN starts_at > now() THEN starts_at END,
              CASE WHEN ends_at > now() THEN ends_at END) AS next_transition_at
    FROM competitions c;
