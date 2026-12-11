package server

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"io/fs"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/match-with-us/website/internal/web"
	"golang.org/x/text/language"
)

//go:embed templates/*.tmpl
var documentTemplates embed.FS

type documentView struct {
	Templates map[string]string `json:"templates"`
	Messages  map[string]string `json:"messages"`
}
type renderer struct {
	t        *template.Template
	messages map[string]string
}
type renderers map[string]*renderer

func loadRenderers(files fs.FS) (renderers, error) {
	raw, err := fs.ReadFile(files, "views.json")
	if err != nil {
		return nil, err
	}
	var views map[string]documentView
	if err = json.Unmarshal(raw, &views); err != nil {
		return nil, err
	}
	out := renderers{}
	for key, view := range views {
		tr := func(key string) string { return view.Messages[key] }
		t := template.New("document").Delims("[[", "]]").Funcs(template.FuncMap{"T": tr, "markdown": renderMarkdown})
		if _, err := t.ParseFS(documentTemplates, "templates/*.tmpl"); err != nil {
			return nil, err
		}
		for name, fragment := range view.Templates {
			if _, err := t.New(name).Parse(fragment); err != nil {
				return nil, fmt.Errorf("%s %s: %w", key, name, err)
			}
		}
		out[key] = &renderer{t, view.Messages}
	}
	return out, nil
}

var embeddedDocuments = sync.OnceValues(func() (renderers, error) { return loadRenderers(web.Assets()) })

// The dev server atomically replaces views.json after component edits. Parse it
// once per build, including simultaneous navigations during a live reload.
var developmentViews struct {
	sync.Mutex
	path     string
	modified time.Time
	data     renderers
}

func localRenderers(dir string) (renderers, error) {
	developmentViews.Lock()
	defer developmentViews.Unlock()
	files := os.DirFS(dir)
	stat, err := fs.Stat(files, "views.json")
	if err != nil {
		return nil, err
	}
	if developmentViews.path == dir && developmentViews.modified.Equal(stat.ModTime()) {
		return developmentViews.data, nil
	}
	data, err := loadRenderers(files)
	if err != nil {
		return nil, err
	}
	developmentViews.path, developmentViews.modified, developmentViews.data = dir, stat.ModTime(), data
	return data, nil
}

func documentRenderer(lang, theme string) (*renderer, error) {
	var all renderers
	var err error
	if dir := os.Getenv("MWU_DOCUMENT_DIR"); dir != "" {
		all, err = localRenderers(dir)
	} else {
		all, err = embeddedDocuments()
	}
	if err != nil {
		return nil, err
	}
	r := all[lang+"/"+theme]
	if r == nil {
		return nil, errors.New("document language unavailable")
	}
	return r, nil
}
func (r *renderer) render(name string, data any) (template.HTML, error) {
	var b bytes.Buffer
	err := r.t.ExecuteTemplate(&b, name, data)
	return template.HTML(b.String()), err
}

var langMatch = language.NewMatcher([]language.Tag{language.English, language.SimplifiedChinese})

func documentPreferences(c fiber.Ctx) (lang, theme string) {
	lang = c.Cookies("mwu_lang")
	if lang != "en" && lang != "zh-CN" {
		tags, _, _ := language.ParseAcceptLanguage(c.Get("Accept-Language"))
		_, i, _ := langMatch.Match(tags...)
		lang = []string{"en", "zh-CN"}[i]
	}
	theme = c.Cookies("mwu_theme")
	if theme != "dark" && theme != "light" {
		theme = "system"
	}
	return
}

type documentState struct {
	Resources map[string]any `json:"resources"`
	ID        string         `json:"id,omitempty"`
}
type documentModel struct {
	messages map[string]string

	Lang, Theme                         string
	Path, LoginURL, ReturnTo, ErrorCode string
	Title, Description, Canonical       string
	Status                              int
	Noindex                             bool

	User     *Profile
	Schools  []School
	Links    []SocialLink
	Sessions []fiber.Map
	Section  string

	Item                   *Competition
	Page                   CompetitionPage
	Tags                   []dimension
	Query                  url.Values
	Search, Previous, Next string

	Today, Month, DayLabel               string
	Days                                 [][]string
	Weekdays                             []string
	Personal, Global                     CompetitionPage
	Events, PersonalEvents, GlobalEvents []CalendarEvent

	State                       documentState
	Content, Navigation, Assets template.HTML
}

func (d documentModel) CommunityLinks() []SocialLink {
	links := []SocialLink{{Label: "X"}, {Label: "Discord"}}
	positions := map[string]int{"x": 0, "discord": 1}
	for _, link := range d.Links {
		key := strings.ToLower(strings.TrimSpace(link.Label))
		if i, ok := positions[key]; ok {
			links[i].URL = link.URL
		} else {
			positions[key] = len(links)
			links = append(links, link)
		}
	}
	return links
}

func (d documentModel) SchoolName(s School) string {
	if d.Lang == "zh-CN" {
		return s.NameZh
	}
	return s.NameEn
}
func (d documentModel) Label(tag tagLabel) string {
	if d.Lang == "zh-CN" {
		return tag.NameZh
	}
	return tag.NameEn
}
func (d documentModel) Initial() string {
	if d.User == nil {
		return ""
	}
	for _, v := range d.User.DisplayName {
		return string(v)
	}
	return "?"
}
func (d documentModel) Selected(dimension, key string) bool {
	if !d.Query.Has(dimension) {
		return dimension != "status" || key != "ended" || d.Query.Get("scope") == "authored"
	}
	for _, values := range d.Query[dimension] {
		for _, selected := range strings.Split(values, ",") {
			if selected == key {
				return true
			}
		}
	}
	return false
}
func (d documentModel) TagSelected(dim, key string) bool {
	if d.Item == nil {
		return false
	}
	for _, k := range d.Item.Tags[dim] {
		if k == key {
			return true
		}
	}
	return false
}
func (d documentModel) CanPublish() bool { return d.User != nil && d.User.Complete }
func (d documentModel) Owned() bool {
	return d.Item != nil && d.User != nil && d.User.ID == d.Item.Author.ID
}
func (d documentModel) FollowHref() string {
	if d.User == nil {
		return d.LoginURL
	}
	if d.User.Complete {
		return ""
	}
	target := url.URL{Path: d.Path, RawQuery: d.Query.Encode()}
	return "/settings/profile?returnTo=" + url.QueryEscape(target.RequestURI())
}
func (d documentModel) FormatDate(e Endpoint, zone string) string {
	if e.Date != nil {
		v, err := time.Parse(time.DateOnly, *e.Date)
		if err != nil {
			return *e.Date
		}
		if d.Lang == "zh-CN" {
			return v.Format("2006年1月2日")
		}
		return v.Format("Jan 2, 2006")
	}
	if e.At == nil {
		return ""
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		loc = time.UTC
	}
	v := e.At.In(loc)
	if d.Lang == "zh-CN" {
		return v.Format("2006年1月2日 15:04")
	}
	return v.Format("Jan 2, 2006, 3:04 PM")
}
func (d *documentModel) dates(now time.Time) {
	now = now.In(time.FixedZone("Asia/Shanghai", 8*60*60))
	d.Today = now.Format(time.DateOnly)
	d.Month = now.Format("January 2006")
	d.DayLabel = now.Format("Mon, Jan 2")
	d.Weekdays = []string{"Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"}
	if d.Lang == "zh-CN" {
		d.Month = now.Format("2006年1月")
		d.Weekdays = []string{"一", "二", "三", "四", "五", "六", "日"}
		d.DayLabel = now.Format("1月2日") + " 周" + d.Weekdays[(int(now.Weekday())+6)%7]
	}
	first := time.Date(now.Year(), now.Month(), 1, 12, 0, 0, 0, now.Location())
	first = first.AddDate(0, 0, -(int(first.Weekday())+6)%7)
	for day := first; !day.After(now) || day.Month() == now.Month(); {
		week := make([]string, 7)
		for i := range week {
			week[i] = day.Format(time.DateOnly)
			day = day.AddDate(0, 0, 1)
		}
		d.Days = append(d.Days, week)
	}
}
func (d documentModel) DayNumber(day string) string { return strings.TrimPrefix(day[8:], "0") }
func (d documentModel) ThisMonth(day string) bool   { return strings.HasPrefix(day, d.Today[:7]) }
func (d documentModel) SchoolHref(key string) string {
	return "/api/v1/auth/login/" + url.PathEscape(key) + "?returnTo=" + url.QueryEscape(d.ReturnTo)
}
func (d *documentModel) pagination() {
	urlFor := func(n int) string {
		q := url.Values{}
		for k, v := range d.Query {
			q[k] = v
		}
		q.Set("page", strconv.Itoa(n))
		return "/competition?" + q.Encode()
	}
	if d.Page.Page > 1 {
		d.Previous = urlFor(d.Page.Page - 1)
	}
	if d.Page.Total > d.Page.Page*d.Page.PageSize {
		d.Next = urlFor(d.Page.Page + 1)
	}
}

func (s *Server) loadPage(c fiber.Ctx, d *documentModel) (string, error) {
	ctx := c.Context()
	parts := strings.Split(strings.Trim(d.Path, "/"), "/")
	userID := ""
	if d.User != nil {
		userID = d.User.ID
	}
	seed := d.State.Resources
	var e error
	loadTags := func() error {
		tags, err := s.tagDimensions(ctx)
		d.Tags = tags
		seed["/tags"] = tags
		return err
	}
	loadList := func(q url.Values) (CompetitionPage, error) {
		list, e := s.competitionPage(ctx, userID, q)
		seed["/competitions?"+q.Encode()] = list
		return list, e
	}
	switch d.Path {
	case "/":
		if userID == "" {
			return "landing", nil
		}
		d.Personal, e = loadList(url.Values{"scope": {"personal"}})
		if e != nil {
			return "", e
		}
		d.Global, e = loadList(url.Values{"scope": {"global"}})
		if e != nil {
			return "", e
		}
		month, _ := time.Parse("2006-01", d.Today[:7])
		for _, scope := range []string{"personal", "global"} {
			events, e := s.calendarEvents(ctx, month, scope, userID)
			if e != nil {
				return "", e
			}
			seed["/calendar?month="+d.Today[:7]+"&scope="+scope] = events
			if scope == "personal" {
				d.PersonalEvents = events
			} else {
				d.GlobalEvents = events
			}
		}
		return "dashboard", nil
	case "/login":
		d.Noindex = true
		seed["/auth/providers"] = d.Schools
		d.ErrorCode = c.Query("error")
		return "login", nil
	case "/privacy", "/terms", "/forum":
		return d.Path[1:], nil
	case "/competition":
		if e = loadTags(); e != nil {
			return "", e
		}
		d.Page, e = loadList(d.Query)
		d.pagination()
		return "directory", e
	case "/competition/new":
		return "editor", loadTags()
	case "/settings/profile", "/settings/security", "/settings/preferences":
		d.Section = parts[1]
		if d.Section == "profile" && d.User.Complete {
			d.Page, e = loadList(url.Values{"scope": {"authored"}, "page": {"1"}})
		}
		if d.Section == "security" {
			d.Sessions, e = s.activeSessions(ctx, userID, c.Cookies(sessionCookie))
			seed["/me/sessions"] = d.Sessions
		}
		return "settings-" + d.Section, e
	}
	if (len(parts) == 2 || len(parts) == 3 && parts[2] == "edit") && parts[0] == "competition" {
		id, err := uuid.Parse(parts[1])
		if err != nil {
			return "", fiber.ErrNotFound
		}
		item, err := s.getCompetition(ctx, id.String(), userID)
		if err != nil {
			return "", err
		}
		if len(parts) == 3 && item.Author.ID != userID {
			return "", fiber.ErrForbidden
		}
		d.Item = &item
		d.State.ID = id.String()
		seed["/competitions/"+d.State.ID] = item
		if err = loadTags(); err != nil {
			return "", err
		}
		if len(parts) == 3 {
			return "editor", nil
		}
		d.Noindex = d.Noindex || item.Moderated || item.Withdrawn
		return "detail", nil
	}
	return "", fiber.ErrNotFound
}
func documentError(err error) int {
	var httpErr *fiber.Error
	switch {
	case errors.As(err, &httpErr):
		return httpErr.Code
	case errors.Is(err, pgx.ErrNoRows):
		return 404
	case errors.Is(err, context.Canceled), errors.Is(err, context.DeadlineExceeded):
		return 503
	}
	return 500
}
func needsAccount(p string) bool {
	switch p {
	case "/forum", "/settings/profile", "/settings/security", "/settings/preferences", "/competition/new":
		return true
	}
	parts := strings.Split(strings.Trim(p, "/"), "/")
	if len(parts) == 3 && parts[0] == "competition" && parts[2] == "edit" {
		_, err := uuid.Parse(parts[1])
		return err == nil
	}
	return false
}

func (d documentModel) Event(c Competition) documentModel {
	d.Item = &c
	return d
}
func (d documentModel) Schedule() string {
	return d.FormatDate(d.Item.Start, d.Item.Timezone) + " – " + d.FormatDate(d.Item.End, d.Item.Timezone)
}
func (d documentModel) Byline() string {
	a := d.Item.Author
	name := a.SchoolNameEn
	if d.Lang == "zh-CN" {
		name = a.SchoolNameZh
	}
	out := strings.NewReplacer("{{displayName}}", a.DisplayName, "{{username}}", a.Username).Replace(d.messages["detail.publishedBy"])
	if name != "" {
		out += " · " + name
	}
	return out
}
func (d documentModel) Scopes() []documentModel {
	personal, global := d, d
	personal.Page, global.Page = d.Personal, d.Global
	personal.Section, global.Section = d.messages["home.following"], d.messages["home.global"]
	personal.Events, global.Events = d.PersonalEvents, d.GlobalEvents
	return []documentModel{personal, global}
}
func (d documentModel) Total() string {
	key := "directory.total_other"
	if d.Page.Total == 1 && d.messages["directory.total_one"] != "" {
		key = "directory.total_one"
	}
	return strings.ReplaceAll(d.messages[key], "{{count}}", strconv.Itoa(d.Page.Total))
}
func (d documentModel) OnDay(day string) []CalendarEvent {
	var out []CalendarEvent
	for _, v := range d.Events {
		if v.Day == day {
			out = append(out, v)
		}
	}
	return out
}

type filterOption struct {
	Label, Href string
	Selected    bool
}
type filterGroup struct {
	Label   string
	Options []filterOption
}

func (d documentModel) FilterGroups() []filterGroup {
	groups := make([]filterGroup, 0, len(d.Tags))
	for _, dim := range d.Tags {
		group := filterGroup{Label: d.Label(dim.tagLabel)}
		for _, tag := range dim.Tags {
			group.Options = append(group.Options, filterOption{
				Label: d.Label(tag), Href: d.FilterHref(dim, tag.Key), Selected: d.Selected(dim.Key, tag.Key),
			})
		}
		groups = append(groups, group)
	}
	return groups
}

func (d documentModel) FilterHref(dim dimension, key string) string {
	query := url.Values{}
	for k, values := range d.Query {
		query[k] = values
	}
	query.Del("page")
	selected := []string{}
	for _, tag := range dim.Tags {
		active := d.Selected(dim.Key, tag.Key)
		if tag.Key == key {
			active = !active
		}
		if active {
			selected = append(selected, tag.Key)
		}
	}
	query.Set(dim.Key, strings.Join(selected, ","))
	return "/competition?" + query.Encode()
}
