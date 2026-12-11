package server

import (
	"encoding/json"
	"io/fs"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"
)

func TestFooterCommunityLinks(t *testing.T) {
	d := documentModel{Links: []SocialLink{
		{Label: "DISCORD", URL: "https://discord.example/community"},
		{Label: "Mastodon", URL: "https://example.social/@campus"},
	}}
	want := []SocialLink{
		{Label: "X"},
		{Label: "Discord", URL: "https://discord.example/community"},
		{Label: "Mastodon", URL: "https://example.social/@campus"},
	}
	if got := d.CommunityLinks(); !slices.Equal(got, want) {
		t.Errorf("community links = %v, want %v", got, want)
	}
}

// The binary smoke build has the same generated views as the distribution.
// Go-only checkouts still exercise the query, authorization and calendar tests.
func TestBuiltDocumentViews(t *testing.T) {
	source := os.DirFS("../../web/dist/client")
	if _, err := fs.Stat(source, "views.json"); os.IsNotExist(err) {
		t.Skip("build web assets to check compiled component views")
	}
	all, err := loadRenderers(source)
	if err != nil {
		t.Fatal(err)
	}
	date := "2026-12-11"
	id := "01970000-0000-7000-8000-000000000001"
	item := Competition{
		CompetitionInput: CompetitionInput{
			Title: "Review <event>", Summary: "Read & verify", Organizer: "School",
			Timezone: "Asia/Shanghai", Start: Endpoint{Date: &date}, End: Endpoint{Date: &date},
			Notes: "## Schedule", Sources: []Source{{"https://example.org", "Notice"}},
		},
		ID: id, Status: "ongoing",
		Author: Author{ID: id, DisplayName: "First Last", Username: "handle"},
	}
	for key, r := range all {
		lang, theme, _ := strings.Cut(key, "/")
		d := documentModel{
			Lang: lang, Theme: theme, Status: 200, Section: "profile", messages: r.messages,
			User: &Profile{ID: id, DisplayName: "First Last", Complete: true},
			Item: &item, Page: CompetitionPage{Items: []Competition{item}, Total: 1, Page: 1, PageSize: 20},
			Tags:     []dimension{{tagLabel{"discipline", "学科", "Discipline"}, []tagLabel{{"math", "数学", "Mathematics"}}}},
			Schools:  []School{{Key: "campus", NameZh: "学校", NameEn: "University"}},
			Links:    []SocialLink{{Label: "Community", URL: "https://example.org"}},
			Sessions: []fiber.Map{{"createdAt": time.Now(), "current": true}},
			State:    documentState{Resources: map[string]any{"/me": map[string]any{"user": nil}}},
		}
		d.dates(time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC))
		d.Personal = d.Page
		d.Global = d.Page
		pages := []string{
			"landing", "directory", "detail", "dashboard", "editor", "login", "privacy", "terms", "forum",
			"settings-profile", "settings-security", "settings-preferences", "workspace-competition",
			"error-400", "error-403", "error-404",
		}
		for _, name := range pages {
			rendered, err := r.render(name, d)
			if err != nil {
				t.Fatalf("%s/%s: %v", key, name, err)
			}
			if strings.Contains(string(rendered), "MWUSLOT") || strings.Contains(string(rendered), "ZgotmplZ") {
				t.Fatalf("%s/%s unsafe or unresolved slot", key, name)
			}
			if name == "directory" && !strings.Contains(string(rendered), "Review &lt;event&gt;") {
				t.Fatalf("%s directory omitted listing", key)
			}
		}
		d.Status = 503
		errorPage, err := r.render("error-service", d)
		if err != nil || !strings.Contains(string(errorPage), ">503</p>") {
			t.Fatalf("%s service error did not preserve HTTP status: %v", key, err)
		}
		rendered, err := r.render("document", d)
		if err != nil {
			t.Fatal(err)
		}
		_, state, ok := strings.Cut(string(rendered), `id="document-state" type="application/json">`)
		if !ok {
			t.Fatal("missing seed")
		}
		state, _, _ = strings.Cut(state, "</script>")
		var got documentState
		if err := json.Unmarshal([]byte(state), &got); err != nil || got.Resources == nil {
			t.Fatalf("invalid seed %q", state)
		}
	}
}

func TestCalendarDocumentSpansShanghaiMonth(t *testing.T) {
	for _, date := range []string{"2026-12-11T00:00:00Z", "2025-08-31T16:01:00Z", "2024-02-29T01:01:00Z", "2026-02-28T15:59:00Z"} {
		now, _ := time.Parse(time.RFC3339, date)
		d := documentModel{Lang: "en"}
		d.dates(now)
		seen := map[string]bool{}
		for _, week := range d.Days {
			if len(week) != 7 {
				t.Fatal(week)
			}
			for _, day := range week {
				if seen[day] {
					t.Fatalf("duplicate %s", day)
				}
				seen[day] = true
			}
		}
		last := now.In(time.FixedZone("Shanghai", 8*60*60))
		monthStart := time.Date(last.Year(), last.Month(), 1, 0, 0, 0, 0, last.Location())
		for day := monthStart; day.Month() == monthStart.Month(); day = day.AddDate(0, 0, 1) {
			if !seen[day.Format(time.DateOnly)] {
				t.Fatalf("missing %s", day)
			}
		}
	}
}
