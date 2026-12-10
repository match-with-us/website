-- +goose Up
CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    username text UNIQUE CHECK (username ~ '^[a-z0-9_]{3,32}$'),
    display_name text CHECK (length(trim(display_name)) BETWEEN 1 AND 80),
    show_school boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((username IS NULL) = (display_name IS NULL))
);
CREATE TABLE oidc_identities (
    user_id uuid PRIMARY KEY REFERENCES users,
    issuer text NOT NULL,
    subject text NOT NULL,
    school_key text NOT NULL,
    real_name text,
    UNIQUE (issuer, subject)
);
CREATE TABLE competitions (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    author_id uuid NOT NULL REFERENCES users,
    title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
    summary text NOT NULL CHECK (length(trim(summary)) BETWEEN 1 AND 2000),
    organizer text NOT NULL CHECK (length(trim(organizer)) BETWEEN 1 AND 200),
    registration_url text,
    notes text NOT NULL DEFAULT '',
    timezone text NOT NULL,
    start_date date,
    start_at timestamptz,
    end_date date,
    end_at timestamptz,
    starts_at timestamptz GENERATED ALWAYS AS (coalesce(start_at, start_date::timestamp AT TIME ZONE timezone)) STORED,
    ends_at timestamptz GENERATED ALWAYS AS (coalesce(end_at, (end_date + 1)::timestamp AT TIME ZONE timezone)) STORED,
    withdrawn_at timestamptz,
    moderated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (num_nonnulls(start_date, start_at) = 1),
    CHECK (num_nonnulls(end_date, end_at) = 1),
    CHECK (starts_at < ends_at)
);
CREATE INDEX competitions_author ON competitions (author_id);
CREATE INDEX competitions_visible_schedule ON competitions (ends_at, starts_at)
    WHERE withdrawn_at IS NULL AND moderated_at IS NULL;
CREATE TABLE competition_sources (
    competition_id uuid NOT NULL REFERENCES competitions ON DELETE CASCADE,
    position integer NOT NULL,
    url text NOT NULL,
    label text NOT NULL DEFAULT '',
    PRIMARY KEY (competition_id, position)
);
CREATE TABLE tag_dimensions (
    key text PRIMARY KEY, name_zh text NOT NULL, name_en text NOT NULL,
    position integer NOT NULL, derived boolean NOT NULL DEFAULT false
);
CREATE TABLE tags (
    dimension text REFERENCES tag_dimensions, key text NOT NULL,
    name_zh text NOT NULL, name_en text NOT NULL, position integer NOT NULL,
    PRIMARY KEY (dimension, key)
);
CREATE TABLE competition_tags (
    competition_id uuid REFERENCES competitions ON DELETE CASCADE,
    dimension text NOT NULL CHECK (dimension <> 'status'), tag text NOT NULL,
    PRIMARY KEY (competition_id, dimension, tag),
    FOREIGN KEY (dimension, tag) REFERENCES tags(dimension, key)
);
CREATE INDEX competition_tags_lookup ON competition_tags (dimension, tag, competition_id);
CREATE TABLE competition_follows (
    user_id uuid REFERENCES users, competition_id uuid REFERENCES competitions ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, competition_id)
);
INSERT INTO tag_dimensions VALUES
('discipline','学科','Discipline',1,false),('type','赛事类型','Competition type',2,false),
('status','状态','Status',3,true);
INSERT INTO tags VALUES
('discipline','math','数学','Mathematics',1),('discipline','physics','物理','Physics',2),
('discipline','cs','计算机','Computer science',3),('discipline','engineering','工程','Engineering',4),
('discipline','life-sciences','生命科学','Life sciences',5),('discipline','humanities','人文社科','Humanities and social sciences',6),
('discipline','business','经管','Economics and business',7),('discipline','design','艺术设计','Art and design',8),('discipline','other','其他','Other',9),
('type','academic','学科竞赛','Academic',1),('type','research','科研','Research',2),
('type','entrepreneurship','创新创业','Innovation and entrepreneurship',3),('type','modeling','数学建模','Mathematical modeling',4),
('type','maker','创客','Maker',5),('type','other','其他','Other',6),
('status','upcoming','未开始','Upcoming',1),('status','ongoing','进行中','Ongoing',2),('status','ended','已结束','Ended',3);
CREATE VIEW competition_schedule AS SELECT c.*,
    CASE WHEN now() < starts_at THEN 'upcoming' WHEN now() < ends_at THEN 'ongoing' ELSE 'ended' END AS status,
    coalesce(start_date,(start_at AT TIME ZONE 'Asia/Shanghai')::date) AS calendar_start,
    coalesce(end_date,(end_at AT TIME ZONE 'Asia/Shanghai')::date) AS calendar_end
FROM competitions c;

-- +goose Down
DROP VIEW competition_schedule;
DROP TABLE competition_follows, competition_tags, tags, tag_dimensions,
    competition_sources, competitions, oidc_identities, users;
