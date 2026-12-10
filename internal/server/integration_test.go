package server

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/match-with-us/website/internal/store"
)

// CI points these variables at disposable services. The local test runner uses
// private Unix sockets and creates a new cluster for each invocation.
func TestDirectoryIntegration(t *testing.T) {
	dbURL, kvURL := os.Getenv("MATCH_TEST_DATABASE_URL"), os.Getenv("MATCH_TEST_REDIS_URL")
	if dbURL == "" || kvURL == "" {
		t.Skip("use bun run test:integration to start the isolated database and session store")
	}
	ctx := t.Context()
	if err := store.Migrate(ctx, dbURL); err != nil {
		t.Fatal(err)
	}
	campus := School{Key: "test-school", Issuer: "https://test-school.invalid", NameZh: "测试大学", NameEn: "Test University"}
	other := School{Key: "another-school", Issuer: "https://other-school.invalid"}
	s, err := Open(ctx, Config{Development: true, PublicURL: "http://localhost:8080", DatabaseURL: dbURL, RedisURL: kvURL, Schools: []School{campus, other}})
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()

	// All concurrent callbacks for this issuer and subject must get the same account.
	subject := uuid.NewString()
	results := make([]string, 8)
	errs := make([]error, len(results))
	var wg sync.WaitGroup
	for i := range results {
		wg.Add(1)
		go func() {
			defer wg.Done()
			results[i], errs[i] = s.identify(ctx, campus, subject, "Private Campus Name")
		}()
	}
	wg.Wait()
	for i, id := range results {
		if errs[i] != nil || id != results[0] {
			t.Fatalf("concurrent identity %d = %q, %v", i, id, errs[i])
		}
	}
	owner := results[0]
	reader, err := s.identify(ctx, other, subject, "")
	if err != nil || owner == reader {
		t.Fatalf("distinct issuers must create distinct accounts: %v", err)
	}
	privateProfile, err := s.profile(ctx, reader)
	if err != nil || privateProfile.RealName != "" || privateProfile.Complete {
		t.Fatalf("account without real-name claim: %+v %v", privateProfile, err)
	}

	app := s.App()
	// Issue sessions through the same server-side method as a successful OIDC callback.
	// These routes belong only to this in-process test app.
	issueCookie := func(user string) *http.Cookie {
		// Create a second app so test-only routes never interact with the SPA fallback.
		authApp := fiber.New()
		authApp.Post("/test-session", func(c fiber.Ctx) error {
			if err := s.newSession(c, user); err != nil {
				return err
			}
			return c.SendStatus(http.StatusNoContent)
		})
		response, err := authApp.Test(httptest.NewRequest("POST", "/test-session", nil))
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		for _, cookie := range response.Cookies() {
			if cookie.Name == sessionCookie {
				return cookie
			}
		}
		t.Fatal("session was not issued")
		return nil
	}
	ownerCookie, readerCookie := issueCookie(owner), issueCookie(reader)
	call := func(method, path string, cookie *http.Cookie, payload any, status int) []byte {
		t.Helper()
		var body []byte
		if payload != nil {
			body, err = json.Marshal(payload)
			if err != nil {
				t.Fatal(err)
			}
		}
		req := httptest.NewRequest(method, "/api/v1"+path, bytes.NewReader(body))
		if cookie != nil {
			req.AddCookie(cookie)
		}
		if payload != nil {
			req.Header.Set("Content-Type", "application/json")
		}
		resp, err := app.Test(req)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		data, err := io.ReadAll(resp.Body)
		if err != nil {
			t.Fatal(err)
		}
		if resp.StatusCode != status {
			t.Fatalf("%s %s: expected %d, got %d: %s", method, path, status, resp.StatusCode, data)
		}
		return data
	}
	handle := "user_" + subject[:8]
	profile := func(cookie *http.Cookie, name string, visible bool) {
		call("PATCH", "/me", cookie, map[string]any{"username": name, "displayName": "Public Alias", "showSchool": visible}, 200)
	}
	profile(ownerCookie, handle, false)
	profile(readerCookie, handle+"_other", false)
	call("PATCH", "/me", readerCookie, map[string]any{"username": handle, "displayName": "Duplicate"}, 409)

	future := time.Now().UTC().AddDate(0, 1, 0)
	start, end := future.Format(time.DateOnly), future.AddDate(0, 0, 1).Format(time.DateOnly)
	payload := CompetitionInput{Title: "Integration " + subject, Summary: "Original announcement", Organizer: "Campus club",
		Timezone: "Asia/Shanghai", Start: Endpoint{Date: &start}, End: Endpoint{Date: &end},
		Sources: []Source{{URL: "https://example.test/info", Label: "Announcement"}, {URL: "https://example.test/details", Label: "Rules"}},
		Tags:    map[string][]string{"discipline": {"math", "physics"}, "type": {"research"}}}
	var item Competition
	if err := json.Unmarshal(call("POST", "/competitions", ownerCookie, payload, 201), &item); err != nil {
		t.Fatal(err)
	}
	detail := "/competitions/" + item.ID
	if item.Status != "upcoming" || len(item.Sources) != 2 || item.Sources[1].Label != "Rules" {
		t.Fatalf("unexpected publication: %+v", item)
	}
	checkIDs := func(filters string, expected int) {
		t.Helper()
		var page struct {
			Total int
			Items []Competition
		}
		if err := json.Unmarshal(call("GET", "/competitions?q="+subject+filters, nil, nil, 200), &page); err != nil {
			t.Fatal(err)
		}
		if page.Total != expected || len(page.Items) != expected {
			t.Fatalf("filter %q returned %d total and %d items", filters, page.Total, len(page.Items))
		}
	}
	checkIDs("", 1)
	checkIDs("&discipline=cs,math&type=research", 1)
	checkIDs("&discipline=math&type=academic", 0)
	checkIDs("&discipline=", 0)
	checkIDs("&status=ended", 0)
	checkIDs("&status=", 0)
	if raw := string(call("GET", detail, nil, nil, 200)); strings.Contains(raw, "Test University") || strings.Contains(raw, "Private Campus Name") {
		t.Fatalf("private identity leaked: %s", raw)
	}
	profile(ownerCookie, handle+"_new", true)
	if raw := string(call("GET", detail, nil, nil, 200)); !strings.Contains(raw, "Test University") || !strings.Contains(raw, handle+"_new") || strings.Contains(raw, "Private Campus Name") {
		t.Fatalf("incorrect public author: %s", raw)
	}
	call("PUT", detail, readerCookie, payload, 404)
	for range 2 {
		call("PUT", detail+"/follow", readerCookie, nil, 204)
	}
	if raw := string(call("GET", "/calendar?month="+start[:7]+"&scope=personal", readerCookie, nil, 200)); !strings.Contains(raw, item.ID) {
		t.Fatal("missing followed competition on calendar")
	}
	for range 2 {
		call("DELETE", detail+"/follow", readerCookie, nil, 204)
	}
	if raw := string(call("GET", "/calendar?month="+start[:7]+"&scope=personal", readerCookie, nil, 200)); strings.Contains(raw, item.ID) {
		t.Fatal("unfollowed competition on personal calendar")
	}

	call("PUT", detail+"/withdrawal", ownerCookie, nil, 204)
	call("GET", detail, nil, nil, 404)
	if err := s.Moderate(ctx, item.ID, true); err != nil {
		t.Fatal(err)
	}
	call("DELETE", detail+"/withdrawal", ownerCookie, nil, 204)
	call("GET", detail, nil, nil, 404)
	checkIDs("", 0)
	if err := s.Moderate(ctx, item.ID, false); err != nil {
		t.Fatal(err)
	}
	call("GET", detail, nil, nil, 200)
	// Revoking another device must preserve the requesting session and invalidate
	// the old cookie immediately, including when the browser still holds it.
	secondDevice := issueCookie(reader)
	var devices []struct {
		ID      string `json:"id"`
		Current bool   `json:"current"`
	}
	if err := json.Unmarshal(call("GET", "/me/sessions", readerCookie, nil, 200), &devices); err != nil || len(devices) != 2 {
		t.Fatalf("expected both devices, got %#v (%v)", devices, err)
	}
	for _, device := range devices {
		if !device.Current {
			call("DELETE", "/me/sessions/"+device.ID, readerCookie, nil, 204)
		}
	}
	if raw := string(call("GET", "/me", secondDevice, nil, 200)); !strings.Contains(raw, `"user":null`) {
		t.Fatal("remotely revoked cookie is still active")
	}
	call("GET", "/me/sessions", readerCookie, nil, 200)
	call("POST", "/auth/logout", readerCookie, nil, 204)
	if raw := string(call("GET", "/me", readerCookie, nil, 200)); !strings.Contains(raw, `"user":null`) {
		t.Fatal("revoked session still active")
	}

	// PostgreSQL now() is fixed for a transaction. Exercise exact transitions
	// using the same view that supplies the public API.
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	for _, tc := range []struct{ start, end, want string }{
		{"now()", "now()+interval '1 hour'", "ongoing"},
		{"now()-interval '1 hour'", "now()", "ended"},
		{"now()+interval '1 second'", "now()+interval '2 seconds'", "upcoming"},
	} {
		stmt := fmt.Sprintf("UPDATE competitions SET start_date=NULL,end_date=NULL,start_at=%s,end_at=%s WHERE id=$1", tc.start, tc.end)
		if _, err := tx.Exec(ctx, stmt, item.ID); err != nil {
			t.Fatal(err)
		}
		var status string
		if err := tx.QueryRow(ctx, "SELECT status FROM competition_schedule WHERE id=$1", item.ID).Scan(&status); err != nil || status != tc.want {
			t.Fatalf("status = %s, want %s (%v)", status, tc.want, err)
		}
	}
	_, err = tx.Exec(ctx, "UPDATE competitions SET timezone='America/New_York',start_at=NULL,end_at=NULL,start_date='2024-03-10',end_date='2024-03-10' WHERE id=$1", item.ID)
	if err != nil {
		t.Fatal(err)
	}
	var hours int
	if err := tx.QueryRow(ctx, "SELECT extract(epoch FROM ends_at-starts_at)::int/3600 FROM competition_schedule WHERE id=$1", item.ID).Scan(&hours); err != nil || hours != 23 {
		t.Fatalf("DST all-day duration = %d hours (%v)", hours, err)
	}
}
