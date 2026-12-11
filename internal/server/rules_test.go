package server

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func TestConfigurationExpandsOnlyExplicitSecretReferences(t *testing.T) {
	t.Setenv("MWU_TEST_CLIENT_ID", "local-client")
	path := filepath.Join(t.TempDir(), "config.yaml")
	content := `public_url: http://localhost:8080
development: true
database_url: postgres://u:p@localhost/test
redis_url: redis://localhost:6379
schools:
  - key: example
    name_zh: 测试大学
    name_en: Test University
    issuer: http://localhost:5556/dex
    client_id: '${MWU_TEST_CLIENT_ID}'
    client_secret: 'literal$dollar'
    scopes: [openid, offline_access, profile]
`
	if err := os.WriteFile(path, []byte(content), 0600); err != nil {
		t.Fatal(err)
	}
	config, err := ReadConfig(path)
	if err != nil {
		t.Fatal(err)
	}
	school := config.Schools[0]
	if strings.Join(school.Scopes, " ") != "openid profile" {
		t.Fatalf("unexpected sign-in scopes: %v", school.Scopes)
	}
	if school.ClientID != "local-client" || school.ClientSecret != "literal$dollar" {
		t.Fatal("environment references and literal secrets did not retain their intended values")
	}
}

func TestDateOnlyEndIncludesWholeCompetitionDay(t *testing.T) {
	for _, tc := range []struct {
		zone, date string
		duration   time.Duration
	}{
		{"Asia/Shanghai", "2026-12-10", 24 * time.Hour},
		{"America/New_York", "2026-03-08", 23 * time.Hour},
		{"America/New_York", "2026-11-01", 25 * time.Hour},
	} {
		t.Run(tc.zone+tc.date, func(t *testing.T) {
			zone, err := time.LoadLocation(tc.zone)
			if err != nil {
				t.Fatal(err)
			}
			ep := Endpoint{Date: &tc.date}
			start, err := ep.boundary(zone, false)
			if err != nil {
				t.Fatal(err)
			}
			end, err := ep.boundary(zone, true)
			if err != nil {
				t.Fatal(err)
			}
			if end.Sub(start) != tc.duration || end.Hour() != 0 {
				t.Fatalf("unexpected boundaries %s / %s", start, end)
			}
		})
	}
}
func TestShareMetadataEscapesSourcesAndReplacesDefaults(t *testing.T) {
	views := fstest.MapFS{"views.json": &fstest.MapFile{Data: []byte(`{"en/system":{"templates":{"header":"<header></header>","footer":"<footer></footer>"}}}`)}}
	all, err := loadRenderers(views)
	if err != nil {
		t.Fatal(err)
	}
	model := documentModel{Lang: "en", Theme: "system", Status: 200, Title: "Arts & Sciences", Description: `Research "week" <2026>`, Canonical: "https://example.org/competition/123"}
	body, err := all["en/system"].render("document", model)
	if err != nil {
		t.Fatal(err)
	}
	got := string(body)
	for _, s := range []string{"Arts &amp; Sciences", "&#34;week&#34; &lt;2026&gt;", `<meta charset="utf-8">`, `property="og:url"`} {
		if !strings.Contains(got, s) {
			t.Errorf("missing %q in %s", s, got)
		}
	}
	if strings.Contains(got, "Generic") || strings.Count(got, "<title>") != 1 || strings.Count(got, `property="og:title"`) != 1 {
		t.Fatal(got)
	}
}
func TestProfileBoundReturnPath(t *testing.T) {
	for _, path := range []string{"", "https://example.org/a", "//example.org/a", "/%2fother", "/\\host"} {
		if got := localPath(path); got != "/" {
			t.Errorf("unexpected return path %q", got)
		}
	}
	if path := "/competition?discipline=math"; localPath(path) != path {
		t.Fatal(path)
	}
}
func TestCalendarInput(t *testing.T) {
	raw := `{"title":"Test","summary":"Summary","organizer":"University","sources":[{"url":"https://example.org/info"}],"tags":{"discipline":["physics"],"type":["research"]},"start":{"date":"2027-01-02"},"end":{"date":"2027-01-02"}}`
	var i CompetitionInput
	if err := json.Unmarshal([]byte(raw), &i); err != nil {
		t.Fatal(err)
	}
	if err := i.validate(); err != nil || i.Timezone != "Asia/Shanghai" {
		t.Fatalf("%s, %v", i.Timezone, err)
	}
	day := "2027-01-01"
	i.End = Endpoint{Date: &day}
	if err := i.validate(); err == nil {
		t.Fatal("invalid end accepted")
	}
	i.End = i.Start
	i.Tags["status"] = []string{"upcoming"}
	if err := i.validate(); err == nil {
		t.Fatal("user-supplied status accepted")
	}
}
