package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"testing"

	"github.com/gofiber/fiber/v3"
	"github.com/redis/go-redis/v9"
)

func testCallback(t *testing.T, s *Server, query url.Values, cookie *http.Cookie) *url.URL {
	t.Helper()
	app := fiber.New()
	app.Get(callbackPath+":key", s.callback)
	req := httptest.NewRequest("GET", callbackPath+"campus?"+query.Encode(), nil)
	req.Header.Set("Accept", "text/html,application/xhtml+xml,*/*;q=0.8")
	if cookie != nil {
		req.AddCookie(cookie)
	}
	response, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusFound {
		t.Fatalf("expected a browser redirect, got %d", response.StatusCode)
	}
	location, err := response.Location()
	if err != nil || location.Path != "/login" || location.Host != "" {
		t.Fatalf("expected a local sign-in page, got %v (%v)", location, err)
	}
	return location
}

func TestCallbackPreservesJSONErrors(t *testing.T) {
	app := fiber.New(fiber.Config{ErrorHandler: errorResponse})
	server := &Server{}
	app.Get(callbackPath+":key", server.callback)
	req := httptest.NewRequest("GET", callbackPath+"campus", nil)
	req.Header.Set("Accept", "application/json")
	response, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var body struct{ Error string }
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil || response.StatusCode != http.StatusBadRequest || body.Error != "invalid_login_state" {
		t.Fatalf("expected a structured login error, got status %d and body %+v (%v)", response.StatusCode, body, err)
	}
}

func TestUnboundCallbackOffersRetry(t *testing.T) {
	state := digest(token())
	for _, tc := range []struct {
		name, state string
		cookie      *http.Cookie
	}{
		{"no state", "", nil},
		{"malformed state", "invalid", nil},
		{"mismatched cookie", state, &http.Cookie{Name: "mwu_login_" + state, Value: token()}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			query := url.Values{"state": {tc.state}, "returnTo": {"/profile"}}
			location := testCallback(t, &Server{}, query, tc.cookie)
			if location.Query().Get("error") != "invalid_login_state" || location.Query().Has("returnTo") {
				t.Fatal("unbound callback must restart login without a return path")
			}
		})
	}
}

func TestCallbackConsumesOnlyBoundTransaction(t *testing.T) {
	raw := os.Getenv("MATCH_TEST_REDIS_URL")
	if raw == "" {
		t.Skip("requires a disposable Redis or Valkey service")
	}
	opts, err := redis.ParseURL(raw)
	if err != nil {
		t.Fatal(err)
	}
	kv := redis.NewClient(opts)
	defer kv.Close()
	s := &Server{kv: kv, schools: map[string]School{"campus": {Key: "campus"}}}
	proof := token()
	state := digest(proof)
	query := url.Values{"state": {state}, "error": {"access_denied"}}
	cookie := &http.Cookie{Name: "mwu_login_" + state, Value: proof}
	data, err := json.Marshal(loginTransaction{School: "campus", ReturnTo: "/competition?scope=public"})
	if err != nil {
		t.Fatal(err)
	}
	if err := kv.Set(context.Background(), "mwu:login:"+digest(state), data, loginTTL).Err(); err != nil {
		t.Fatal(err)
	}
	if code := testCallback(t, s, query, nil).Query().Get("error"); code != "invalid_login_state" {
		t.Fatal(code)
	}
	first := testCallback(t, s, query, cookie).Query()
	if first.Has("error") || first.Get("returnTo") != "/competition?scope=public" {
		t.Fatal("cancelled login lost its verified return path")
	}
	second := testCallback(t, s, query, cookie).Query()
	if len(second) != 0 {
		t.Fatal("consumed transaction must require a new login")
	}
	if expired := testCallback(t, s, query, nil); expired.String() != "/login" {
		t.Fatalf("expired cookie and transaction should offer a fresh login, got %v", expired)
	}
}
