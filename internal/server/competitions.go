package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/match-with-us/website/internal/store/db"
)

type Endpoint struct {
	Date *string    `json:"date,omitempty"`
	At   *time.Time `json:"at,omitempty"`
}
type Source struct {
	URL   string `json:"url"`
	Label string `json:"label"`
}
type CompetitionInput struct {
	Title           string              `json:"title"`
	Summary         string              `json:"summary"`
	Organizer       string              `json:"organizer"`
	RegistrationURL string              `json:"registrationUrl"`
	Notes           string              `json:"notes"`
	Timezone        string              `json:"timezone"`
	Start           Endpoint            `json:"start"`
	End             Endpoint            `json:"end"`
	Sources         []Source            `json:"sources"`
	Tags            map[string][]string `json:"tags"`
}
type Author struct {
	ID           string `json:"id"`
	Username     string `json:"username"`
	DisplayName  string `json:"displayName"`
	SchoolNameZh string `json:"schoolNameZh,omitempty"`
	SchoolNameEn string `json:"schoolNameEn,omitempty"`
}
type Competition struct {
	CompetitionInput
	ID        string    `json:"id"`
	Author    Author    `json:"author"`
	Status    string    `json:"status"`
	Followed  bool      `json:"followed"`
	Withdrawn bool      `json:"withdrawn"`
	Moderated bool      `json:"moderated"`
	CreatedAt time.Time `json:"createdAt"`
}

func (e Endpoint) boundary(zone *time.Location, end bool) (time.Time, error) {
	if (e.Date == nil) == (e.At == nil) {
		return time.Time{}, errors.New("exactly one endpoint representation required")
	}
	if e.At != nil {
		if e.At.Year() < 1 {
			return time.Time{}, errors.New("invalid year")
		}
		return *e.At, nil
	}
	day, err := time.ParseInLocation(time.DateOnly, *e.Date, zone)
	if err != nil {
		return time.Time{}, err
	}
	if day.Year() < 1 {
		return time.Time{}, errors.New("invalid year")
	}
	if end {
		day = day.AddDate(0, 0, 1)
	}
	return day, nil
}
func (i *CompetitionInput) validate() error {
	i.Title = strings.TrimSpace(i.Title)
	i.Organizer = strings.TrimSpace(i.Organizer)
	i.Summary = strings.TrimSpace(i.Summary)
	for _, field := range []struct {
		s string
		n int
	}{{i.Title, 200}, {i.Summary, 2000}, {i.Organizer, 200}} {
		if field.s == "" || utf8.RuneCountInString(field.s) > field.n {
			return fiber.NewError(400, "invalid_competition")
		}
	}
	if i.Timezone == "" {
		i.Timezone = "Asia/Shanghai"
	}
	zone, e := time.LoadLocation(i.Timezone)
	if e != nil || i.Timezone == "Local" {
		return fiber.NewError(400, "invalid_timezone")
	}
	start, e1 := i.Start.boundary(zone, false)
	end, e2 := i.End.boundary(zone, true)
	// In a mixed date/instant period a local midnight can fall in a time zone
	// transition. Let the database check its canonical bounds in that case.
	samePrecision := (i.Start.Date == nil) == (i.End.Date == nil)
	if e1 != nil || e2 != nil || (samePrecision && !end.After(start)) {
		return fiber.NewError(400, "invalid_period")
	}
	if len(i.Sources) == 0 || i.RegistrationURL != "" && !validHTTP(i.RegistrationURL) {
		return fiber.NewError(400, "invalid_links")
	}
	for _, source := range i.Sources {
		if !validHTTP(source.URL) {
			return fiber.NewError(400, "invalid_links")
		}
	}
	if len(i.Tags["discipline"]) == 0 || len(i.Tags["type"]) == 0 {
		return fiber.NewError(400, "missing_tags")
	}
	for dim, keys := range i.Tags {
		if dim == "status" || len(keys) == 0 {
			return fiber.NewError(400, "invalid_tags")
		}
		seen := map[string]bool{}
		for _, key := range keys {
			if key == "" || seen[key] {
				return fiber.NewError(400, "invalid_tags")
			}
			seen[key] = true
		}
	}
	return nil
}

func (s *Server) save(c fiber.Ctx) error {
	author, e := s.require(c, true)
	if e != nil {
		return e
	}
	var in CompetitionInput
	if e := readJSON(c, &in); e != nil {
		return e
	}
	if e := in.validate(); e != nil {
		return e
	}
	ctx := c.Context()
	tx, e := s.pool.Begin(ctx)
	if e != nil {
		return e
	}
	defer tx.Rollback(ctx)
	values := []any{author, in.Title, in.Summary, in.Organizer, in.RegistrationURL, in.Notes, in.Timezone, in.Start.Date, in.Start.At, in.End.Date, in.End.At}
	var id string
	if c.Method() == "POST" {
		e = tx.QueryRow(ctx, `INSERT INTO competitions
   (author_id,title,summary,organizer,registration_url,notes,timezone,start_date,start_at,end_date,end_at)
   VALUES($1,$2,$3,$4,nullif($5,''),$6,$7,$8::text::date,$9,$10::text::date,$11)
   RETURNING id::text`, values...).Scan(&id)
	} else {
		id, e = pathID(c)
		if e != nil {
			return e
		}
		e = tx.QueryRow(ctx, `UPDATE competitions SET title=$2,summary=$3,organizer=$4,registration_url=nullif($5,''),
   notes=$6,timezone=$7,start_date=$8::text::date,start_at=$9,end_date=$10::text::date,end_at=$11,
   updated_at=now() WHERE id=$12 AND author_id=$1 RETURNING id::text`, append(values, id)...).Scan(&id)
	}
	if e != nil {
		return e
	}
	if _, e = tx.Exec(ctx, "DELETE FROM competition_sources WHERE competition_id=$1", id); e != nil {
		return e
	}
	if _, e = tx.Exec(ctx, "DELETE FROM competition_tags WHERE competition_id=$1", id); e != nil {
		return e
	}
	for pos, src := range in.Sources {
		if _, e = tx.Exec(ctx, "INSERT INTO competition_sources(competition_id,position,url,label) VALUES($1,$2,$3,$4)", id, pos, src.URL, src.Label); e != nil {
			return e
		}
	}
	for dimension, keys := range in.Tags {
		n, e := tx.Exec(ctx, `INSERT INTO competition_tags(competition_id,dimension,tag)
   SELECT $1,t.dimension,t.key FROM tags t JOIN tag_dimensions d ON d.key=t.dimension
   WHERE NOT d.derived AND t.dimension=$2 AND t.key=ANY($3::text[])`, id, dimension, keys)
		if e != nil {
			return e
		}
		if n.RowsAffected() != int64(len(keys)) {
			return fiber.NewError(400, "invalid_tags")
		}
	}
	if e = tx.Commit(ctx); e != nil {
		return e
	}
	item, e := s.getCompetition(ctx, id, author)
	if e != nil {
		return e
	}
	if c.Method() == "POST" {
		c.Status(201)
	}
	return c.JSON(item)
}

const displayColumns = `
 c.id::text,c.title,c.summary,c.organizer,coalesce(c.registration_url,''),c.notes,c.timezone,
 c.start_date::text,c.start_at,c.end_date::text,c.end_at,c.status,c.created_at,
 c.withdrawn_at IS NOT NULL,c.moderated_at IS NOT NULL,
 u.id::text,u.username,u.display_name,CASE WHEN u.show_school THEN i.school_key ELSE '' END,
 EXISTS (SELECT FROM competition_follows f WHERE f.competition_id=c.id AND f.user_id=nullif(@viewer,'')::uuid),
 coalesce((SELECT jsonb_agg(jsonb_build_object('url',s.url,'label',s.label) ORDER BY s.position)
    FROM competition_sources s WHERE s.competition_id=c.id),'[]'::jsonb),
 coalesce((SELECT jsonb_object_agg(dimension,keys) FROM
   (SELECT dimension,jsonb_agg(tag ORDER BY tag) AS keys FROM competition_tags
    WHERE competition_id=c.id GROUP BY dimension) label_groups),'{}'::jsonb)`
const joined = ` FROM competition_schedule c JOIN users u ON u.id=c.author_id
 JOIN oidc_identities i ON i.user_id=u.id `

func (s *Server) scanCompetition(row pgx.Row) (Competition, error) {
	var item Competition
	var school string
	err := row.Scan(&item.ID, &item.Title, &item.Summary, &item.Organizer, &item.RegistrationURL, &item.Notes, &item.Timezone,
		&item.Start.Date, &item.Start.At, &item.End.Date, &item.End.At, &item.Status, &item.CreatedAt, &item.Withdrawn, &item.Moderated,
		&item.Author.ID, &item.Author.Username, &item.Author.DisplayName, &school, &item.Followed, &item.Sources, &item.Tags)
	if school != "" {
		item.Author.SchoolNameZh = s.schools[school].NameZh
		item.Author.SchoolNameEn = s.schools[school].NameEn
	}
	return item, err
}
func (s *Server) getCompetition(ctx context.Context, id, viewer string) (Competition, error) {
	return s.scanCompetition(s.pool.QueryRow(ctx, "SELECT "+displayColumns+joined+` WHERE c.id=@id AND
 ((c.withdrawn_at IS NULL AND c.moderated_at IS NULL) OR c.author_id=nullif(@viewer,'')::uuid)`, pgx.NamedArgs{"id": id, "viewer": viewer}))
}
func (s *Server) detail(c fiber.Ctx) error {
	id, e := pathID(c)
	if e != nil {
		return e
	}
	viewer, e := s.userID(c)
	if e != nil {
		return e
	}
	item, e := s.getCompetition(c.Context(), id, viewer)
	if e != nil {
		return e
	}
	return c.JSON(item)
}

type CompetitionPage struct {
	Items    []Competition `json:"items"`
	Total    int           `json:"total"`
	Page     int           `json:"page"`
	PageSize int           `json:"pageSize"`
}

func (s *Server) list(c fiber.Ctx) error {
	viewer, e := s.userID(c)
	if e != nil {
		return e
	}
	query, e := url.ParseQuery(string(c.Request().URI().QueryString()))
	if e != nil {
		return fiber.NewError(400, "invalid_filters")
	}
	result, e := s.competitionPage(c.Context(), viewer, query)
	if e != nil {
		return e
	}
	return c.JSON(result)
}
func (s *Server) competitionPage(ctx context.Context, viewer string, query url.Values) (CompetitionPage, error) {
	scope := query.Get("scope")
	if scope == "" {
		scope = "global"
	}
	if scope != "global" && scope != "personal" && scope != "authored" {
		return CompetitionPage{}, fiber.NewError(400, "invalid_scope")
	}
	if scope != "global" && viewer == "" {
		return CompetitionPage{}, fiber.NewError(401, "login_required")
	}
	p := query.Get("page")
	if !query.Has("page") {
		p = "1"
	}
	page, e := strconv.Atoi(p)
	if e != nil || page < 1 || page > 1000000 {
		return CompetitionPage{}, fiber.NewError(400, "invalid_page")
	}
	filters := map[string][]string{}
	for dim, values := range query {
		switch dim {
		case "scope", "status", "page", "q":
			continue
		}
		keys := []string{}
		for _, v := range values {
			if v != "" {
				keys = append(keys, strings.Split(v, ",")...)
			}
		}
		filters[dim] = keys
	}
	statuses := []string{"ongoing", "upcoming"}
	if scope == "authored" {
		statuses = append(statuses, "ended")
	}
	if query.Has("status") {
		statuses = []string{}
		for _, v := range query["status"] {
			if v != "" {
				statuses = append(statuses, strings.Split(v, ",")...)
			}
		}
	}
	raw, e := json.Marshal(filters)
	if e != nil {
		return CompetitionPage{}, e
	}
	args := pgx.NamedArgs{"viewer": viewer, "scope": scope, "search": query.Get("q"), "statuses": statuses, "filters": string(raw)}
	where := ` WHERE (CASE WHEN @scope='authored' THEN c.author_id=nullif(@viewer,'')::uuid
   ELSE c.withdrawn_at IS NULL AND c.moderated_at IS NULL END)
 AND (@scope<>'personal' OR EXISTS (SELECT FROM competition_follows f
   WHERE f.user_id=nullif(@viewer,'')::uuid AND f.competition_id=c.id))
 AND (@search='' OR strpos(lower(c.title||' '||c.summary||' '||c.organizer),lower(@search))>0)
 AND c.status=ANY(@statuses::text[])
 AND NOT EXISTS (SELECT FROM jsonb_each(@filters::jsonb) g(dimension,keys)
   WHERE NOT EXISTS (SELECT FROM competition_tags t WHERE t.competition_id=c.id
    AND t.dimension=g.dimension AND g.keys ? t.tag))`
	const size = 20
	// Use one repeatable snapshot for the count and the requested page.
	tx, e := s.pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if e != nil {
		return CompetitionPage{}, e
	}
	defer tx.Rollback(ctx)
	var total int
	if e = tx.QueryRow(ctx, "SELECT count(*) FROM competition_schedule c"+where, args).Scan(&total); e != nil {
		return CompetitionPage{}, e
	}
	args["offset"] = (page - 1) * size
	rows, e := tx.Query(ctx, "SELECT "+displayColumns+joined+where+` ORDER BY
 CASE c.status WHEN 'ongoing' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END,
 CASE WHEN c.status='ongoing' THEN c.ends_at WHEN c.status='upcoming' THEN c.starts_at END,
 CASE WHEN c.status='ended' THEN c.ends_at END DESC,c.id LIMIT 20 OFFSET @offset`, args)
	if e != nil {
		return CompetitionPage{}, e
	}
	defer rows.Close()
	items := []Competition{}
	for rows.Next() {
		item, e := s.scanCompetition(rows)
		if e != nil {
			return CompetitionPage{}, e
		}
		items = append(items, item)
	}
	if e = rows.Err(); e != nil {
		return CompetitionPage{}, e
	}
	return CompetitionPage{items, total, page, size}, nil
}
func (s *Server) withdraw(c fiber.Ctx) error {
	author, e := s.require(c, true)
	if e != nil {
		return e
	}
	id, e := pathID(c)
	if e != nil {
		return e
	}
	n, e := s.q.WithdrawCompetition(c.Context(), db.WithdrawCompetitionParams{ID: id, Author: author, Hidden: c.Method() == "PUT"})
	if e != nil {
		return e
	}
	if n == 0 {
		return fiber.NewError(404, "not_found")
	}
	return c.SendStatus(204)
}
func (s *Server) follow(c fiber.Ctx) error {
	user, e := s.require(c, true)
	if e != nil {
		return e
	}
	id, e := pathID(c)
	if e != nil {
		return e
	}
	if c.Method() == "PUT" {
		var visible bool
		e = s.pool.QueryRow(c.Context(), `WITH visible AS (SELECT id FROM competitions WHERE id=$2 AND withdrawn_at IS NULL
    AND moderated_at IS NULL FOR SHARE), inserted AS (INSERT INTO competition_follows(user_id,competition_id)
    SELECT $1,id FROM visible ON CONFLICT DO NOTHING) SELECT EXISTS(SELECT FROM visible)`, user, id).Scan(&visible)
		if e == nil && !visible {
			return fiber.NewError(404, "not_found")
		}
	} else {
		_, e = s.pool.Exec(c.Context(), "DELETE FROM competition_follows WHERE user_id=$1 AND competition_id=$2", user, id)
	}
	if e != nil {
		return e
	}
	return c.SendStatus(204)
}

type tagLabel struct {
	Key    string `json:"key"`
	NameZh string `json:"nameZh"`
	NameEn string `json:"nameEn"`
}
type dimension struct {
	tagLabel
	Tags []tagLabel `json:"tags"`
}

func (s *Server) dictionary(c fiber.Ctx) error {
	dims, err := s.tagDimensions(c.Context())
	if err != nil {
		return err
	}
	return c.JSON(dims)
}
func (s *Server) tagDimensions(ctx context.Context) ([]dimension, error) {
	rows, e := s.q.Dictionary(ctx)
	if e != nil {
		return nil, e
	}
	out := []dimension{}
	for _, row := range rows {
		if len(out) == 0 || out[len(out)-1].Key != row.Dimension {
			out = append(out, dimension{tagLabel: tagLabel{row.Dimension, row.DimensionZh, row.DimensionEn}})
		}
		d := &out[len(out)-1]
		d.Tags = append(d.Tags, tagLabel{row.Key, row.NameZh, row.NameEn})
	}
	return out, nil
}

type CalendarEvent struct {
	ID    string     `json:"competitionId"`
	Title string     `json:"title"`
	Kind  string     `json:"kind"`
	Day   string     `json:"day"`
	Time  *time.Time `json:"time,omitempty"`
}

func (s *Server) calendar(c fiber.Ctx) error {
	month, e := time.Parse("2006-01", c.Query("month"))
	if e != nil {
		return fiber.NewError(400, "invalid_month")
	}
	scope := c.Query("scope", "global")
	if scope != "global" && scope != "personal" {
		return fiber.NewError(400, "invalid_scope")
	}
	user := ""
	if scope == "personal" {
		user, e = s.require(c, false)
		if e != nil {
			return e
		}
	}
	events, e := s.calendarEvents(c.Context(), month, scope, user)
	if e != nil {
		return e
	}
	return c.JSON(events)
}
func (s *Server) calendarEvents(ctx context.Context, month time.Time, scope, user string) ([]CalendarEvent, error) {
	rows, e := s.pool.Query(ctx, `SELECT c.id::text,c.title,v.kind,v.day::text,v.instant
 FROM competition_schedule c CROSS JOIN LATERAL (VALUES ('start',calendar_start,start_at),('end',calendar_end,end_at)) v(kind,day,instant)
 WHERE c.withdrawn_at IS NULL AND c.moderated_at IS NULL AND v.day >= $1 AND v.day < $2
 AND ($3='global' OR EXISTS(SELECT FROM competition_follows f WHERE f.user_id=nullif($4,'')::uuid AND f.competition_id=c.id))
 ORDER BY v.day,v.instant NULLS FIRST,c.title,c.id,v.kind DESC`, month, month.AddDate(0, 1, 0), scope, user)
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	out := []CalendarEvent{}
	for rows.Next() {
		var event CalendarEvent
		if e := rows.Scan(&event.ID, &event.Title, &event.Kind, &event.Day, &event.Time); e != nil {
			return nil, e
		}
		out = append(out, event)
	}
	if e := rows.Err(); e != nil {
		return nil, fmt.Errorf("read calendar: %w", e)
	}
	return out, nil
}
