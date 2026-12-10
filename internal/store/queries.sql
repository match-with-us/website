-- name: GetProfile :one
SELECT u.id::text AS id, coalesce(u.username,'')::text AS username,
       coalesce(u.display_name,'')::text AS display_name, u.show_school,
       i.school_key, coalesce(i.real_name,'')::text AS real_name
FROM users u JOIN oidc_identities i ON i.user_id=u.id WHERE u.id=sqlc.arg(id)::text::uuid;

-- name: UpdateProfile :exec
UPDATE users SET username=sqlc.arg(username)::text, display_name=sqlc.arg(display_name)::text,
show_school=sqlc.arg(show_school), updated_at=now() WHERE id=sqlc.arg(id)::text::uuid;

-- name: Dictionary :many
SELECT d.key AS dimension, d.name_zh AS dimension_zh, d.name_en AS dimension_en,
       t.key, t.name_zh, t.name_en
FROM tag_dimensions d JOIN tags t ON t.dimension=d.key ORDER BY d.position,t.position;

-- name: ModerateCompetition :execrows
UPDATE competitions SET moderated_at=CASE WHEN sqlc.arg(hidden)::boolean THEN now() ELSE NULL END,
updated_at=now() WHERE id=sqlc.arg(id)::text::uuid;

-- name: WithdrawCompetition :execrows
UPDATE competitions SET withdrawn_at=CASE WHEN sqlc.arg(hidden)::boolean THEN now() ELSE NULL END,
updated_at=now() WHERE id=sqlc.arg(id)::text::uuid AND author_id=sqlc.arg(author)::text::uuid;
