package server

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/match-with-us/website/internal/store/db"
	"github.com/redis/go-redis/v9"
	"github.com/zitadel/oidc/v3/pkg/client/rp"
	"github.com/zitadel/oidc/v3/pkg/oidc"
	"golang.org/x/oauth2"
)

const sessionCookie = "mwu_session"
const callbackPath = "/api/v1/auth/callback/"
const sessionTTL = 7 * 24 * time.Hour
const loginTTL = 10 * time.Minute

type loginTransaction struct{ School, Verifier, Nonce, ReturnTo string }
type session struct {
	UserID    string    `json:"userId"`
	UserAgent string    `json:"userAgent"`
	CreatedAt time.Time `json:"createdAt"`
}
type Profile struct {
	ID           string `json:"id"`
	Username     string `json:"username"`
	DisplayName  string `json:"displayName"`
	ShowSchool   bool   `json:"showSchool"`
	SchoolKey    string `json:"schoolKey"`
	SchoolNameZh string `json:"schoolNameZh"`
	SchoolNameEn string `json:"schoolNameEn"`
	RealName     string `json:"realName"`
	Complete     bool   `json:"complete"`
}

func token() string {
	b := make([]byte, 32)
	rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}
func digest(raw string) string { sum := sha256.Sum256([]byte(raw)); return hex.EncodeToString(sum[:]) }
func (s *Server) cookie(c fiber.Ctx, name, value, path string, duration time.Duration) {
	c.Cookie(&fiber.Cookie{Name: name, Value: value, Path: path, HTTPOnly: true, Secure: !s.Config.Development, SameSite: "Lax", MaxAge: int(duration.Seconds()), Expires: time.Now().Add(duration)})
}
func localPath(raw string) string {
	u, err := url.ParseRequestURI(raw)
	if err != nil || !strings.HasPrefix(raw, "/") || strings.HasPrefix(u.Path, "//") || u.IsAbs() || strings.ContainsAny(u.Path, "\\\r\n") {
		return "/"
	}
	return raw
}
func redirect(c fiber.Ctx, where string) error {
	c.Set("Location", where)
	return c.Status(302).Send(nil)
}

func loginError(c fiber.Ctx, reason, returnTo string) error {
	ordinary := reason == "denied" || reason == "expired_login"
	if !ordinary {
		slog.Warn("school sign-in interrupted", "reason", reason)
	}
	code := reason
	status := http.StatusBadRequest
	switch reason {
	case "invalid_state", "missing_login_cookie", "invalid_login_cookie":
		code = "invalid_login_state"
	case "identity_verification_failed":
		status = http.StatusUnauthorized
	case "provider_unavailable":
		status = http.StatusBadGateway
	}
	c.Vary("Accept")
	if code != "denied" && c.Accepts("application/json", "text/html") != "text/html" {
		return fiber.NewError(status, code)
	}
	if code == "invalid_school" {
		code = "invalid_login_state"
	}
	query := url.Values{}
	if !ordinary {
		query.Set("error", code)
	}
	if returnTo != "" {
		query.Set("returnTo", localPath(returnTo))
	}
	return redirect(c, (&url.URL{Path: "/login", RawQuery: query.Encode()}).String())
}

func (s *Server) relyingParty(ctx context.Context, school School, nonce string) (rp.RelyingParty, error) {
	return rp.NewRelyingPartyOIDC(ctx, school.Issuer, school.ClientID, school.ClientSecret, s.Config.PublicURL+callbackPath+school.Key, school.Scopes,
		rp.WithHTTPClient(&http.Client{Timeout: 10 * time.Second}), rp.WithVerifierOpts(rp.WithNonce(func(context.Context) string { return nonce })))
}
func (s *Server) login(c fiber.Ctx) error {
	school, ok := s.schools[c.Params("key")]
	if !ok {
		return fiber.NewError(404, "unknown_school")
	}
	tx := loginTransaction{School: school.Key, Verifier: oauth2.GenerateVerifier(), Nonce: token(), ReturnTo: localPath(c.Query("returnTo"))}
	provider, e := s.relyingParty(c.Context(), school, tx.Nonce)
	if e != nil {
		return loginError(c, "provider_unavailable", tx.ReturnTo)
	}
	// Each tab receives its own callback-scoped cookie. The provider sees only
	// the digest, so a returned state alone cannot prove browser ownership.
	proof := token()
	state := digest(proof)
	raw, e := json.Marshal(tx)
	if e != nil {
		return e
	}
	if e := s.kv.Set(c.Context(), "mwu:login:"+digest(state), raw, loginTTL).Err(); e != nil {
		return e
	}
	s.cookie(c, "mwu_login_"+state, proof, callbackPath+school.Key, loginTTL)
	location := provider.OAuthConfig().AuthCodeURL(state, oauth2.S256ChallengeOption(tx.Verifier), oauth2.SetAuthURLParam("nonce", tx.Nonce))
	return redirect(c, location)
}
func (s *Server) callback(c fiber.Ctx) error {
	state := c.Query("state")
	// Only our fixed-size hex identifiers can become cookie names.
	if len(state) != sha256.Size*2 {
		return loginError(c, "invalid_state", "")
	}
	if _, err := hex.DecodeString(state); err != nil {
		return loginError(c, "invalid_state", "")
	}
	cookieName := "mwu_login_" + state
	transactionKey := "mwu:login:" + digest(state)
	proof := c.Cookies(cookieName)
	if proof == "" {
		// After the transaction and cookie expire together, a browser can
		// restart at the school chooser without consuming any transaction.
		if c.Accepts("application/json", "text/html") == "text/html" {
			exists, err := s.kv.Exists(c.Context(), transactionKey).Result()
			if err != nil {
				return err
			}
			if exists == 0 {
				return loginError(c, "expired_login", "")
			}
		}
		return loginError(c, "missing_login_cookie", "")
	}
	if subtle.ConstantTimeCompare([]byte(state), []byte(digest(proof))) != 1 {
		return loginError(c, "invalid_login_cookie", "")
	}
	raw, e := s.kv.GetDel(c.Context(), transactionKey).Bytes()
	if errors.Is(e, redis.Nil) {
		s.cookie(c, cookieName, "", callbackPath+c.Params("key"), -time.Hour)
		return loginError(c, "expired_login", "")
	}
	if e != nil {
		return e
	}
	s.cookie(c, cookieName, "", callbackPath+c.Params("key"), -time.Hour)
	var tx loginTransaction
	if e := json.Unmarshal(raw, &tx); e != nil {
		return e
	}
	school, ok := s.schools[c.Params("key")]
	if !ok || tx.School != school.Key {
		return loginError(c, "invalid_school", "")
	}
	if c.Query("error") == "access_denied" {
		return loginError(c, "denied", tx.ReturnTo)
	}
	if c.Query("error") != "" {
		return loginError(c, "provider_unavailable", tx.ReturnTo)
	}
	if c.Query("code") == "" {
		return loginError(c, "invalid_state", "")
	}
	provider, e := s.relyingParty(c.Context(), school, tx.Nonce)
	if e != nil {
		return loginError(c, "provider_unavailable", tx.ReturnTo)
	}
	result, e := rp.CodeExchange[*oidc.IDTokenClaims](c.Context(), c.Query("code"), provider, rp.WithCodeVerifier(tx.Verifier))
	if e != nil || result.IDTokenClaims.Subject == "" {
		return loginError(c, "identity_verification_failed", tx.ReturnTo)
	}
	claims := result.IDTokenClaims
	name := privateName(school.NameClaim, claims.Name, claims.Claims)
	// Universities may release the optional profile claim only through UserInfo.
	// The RP verifies the UserInfo subject against the signed ID token.
	if name == "" && school.NameClaim != "" && provider.UserinfoEndpoint() != "" {
		info, err := rp.Userinfo[*oidc.UserInfo](c.Context(), result.AccessToken, result.Type(), claims.Subject, provider)
		if err == nil {
			name = privateName(school.NameClaim, info.Name, info.Claims)
		}
	}
	id, e := s.identify(c.Context(), school, claims.Subject, name)
	if e != nil {
		return e
	}
	if e := s.newSession(c, id); e != nil {
		return e
	}
	p, e := s.profile(c.Context(), id)
	if e != nil {
		return e
	}
	if !p.Complete {
		return redirect(c, "/profile?returnTo="+url.QueryEscape(tx.ReturnTo))
	}
	return redirect(c, tx.ReturnTo)
}

func privateName(claim, standard string, extra map[string]any) string {
	if claim == "name" {
		return standard
	}
	if claim == "" {
		return ""
	}
	value, _ := extra[claim].(string)
	return value
}

func (s *Server) identify(ctx context.Context, school School, subject, name string) (string, error) {
	tx, e := s.pool.Begin(ctx)
	if e != nil {
		return "", e
	}
	defer tx.Rollback(ctx)
	// A lock scoped to this identity serializes concurrent first-time callbacks.
	lockKey := strconv.Itoa(len(school.Issuer)) + ":" + school.Issuer + subject
	if _, e = tx.Exec(ctx, "SELECT pg_advisory_xact_lock(hashtextextended($1,0))", lockKey); e != nil {
		return "", e
	}
	var id string
	e = tx.QueryRow(ctx, "SELECT user_id::text FROM oidc_identities WHERE issuer=$1 AND subject=$2", school.Issuer, subject).Scan(&id)
	if errors.Is(e, pgx.ErrNoRows) {
		if e = tx.QueryRow(ctx, "INSERT INTO users DEFAULT VALUES RETURNING id::text").Scan(&id); e != nil {
			return "", e
		}
		_, e = tx.Exec(ctx, "INSERT INTO oidc_identities(user_id,issuer,subject,school_key,real_name) VALUES($1,$2,$3,$4,nullif($5,''))", id, school.Issuer, subject, school.Key, name)
	} else if e == nil {
		_, e = tx.Exec(ctx, "UPDATE oidc_identities SET school_key=$2,real_name=coalesce(nullif($3,''),real_name) WHERE user_id=$1", id, school.Key, name)
	}
	if e != nil {
		return "", e
	}
	return id, tx.Commit(ctx)
}
func (s *Server) newSession(c fiber.Ctx, id string) error {
	raw := token()
	key := digest(raw)
	now := time.Now().UTC()
	sessionData, e := json.Marshal(session{id, c.Get("User-Agent"), now})
	if e != nil {
		return e
	}
	index := "mwu:sessions:" + id
	_, e = s.kv.TxPipelined(c.Context(), func(p redis.Pipeliner) error {
		p.Set(c.Context(), "mwu:session:"+key, sessionData, sessionTTL)
		p.ZRemRangeByScore(c.Context(), index, "-inf", strconv.FormatInt(now.Unix(), 10))
		p.ZAdd(c.Context(), index, redis.Z{Score: float64(now.Add(sessionTTL).Unix()), Member: key})
		p.Expire(c.Context(), index, sessionTTL)
		return nil
	})
	if e == nil {
		s.cookie(c, sessionCookie, raw, "/", sessionTTL)
	}
	return e
}
func (s *Server) userID(c fiber.Ctx) (string, error) {
	raw := c.Cookies(sessionCookie)
	if raw == "" {
		return "", nil
	}
	b, e := s.kv.Get(c.Context(), "mwu:session:"+digest(raw)).Bytes()
	if errors.Is(e, redis.Nil) {
		return "", nil
	}
	if e != nil {
		return "", e
	}
	var sess session
	e = json.Unmarshal(b, &sess)
	return sess.UserID, e
}
func (s *Server) require(c fiber.Ctx, complete bool) (string, error) {
	id, e := s.userID(c)
	if e != nil {
		return "", e
	}
	if id == "" {
		return "", fiber.NewError(401, "login_required")
	}
	if complete {
		p, e := s.profile(c.Context(), id)
		if e != nil {
			return "", e
		}
		if !p.Complete {
			return "", fiber.NewError(403, "profile_required")
		}
	}
	return id, nil
}
func (s *Server) profile(ctx context.Context, id string) (Profile, error) {
	row, e := s.q.GetProfile(ctx, id)
	school := s.schools[row.SchoolKey]
	return Profile{row.ID, row.Username, row.DisplayName, row.ShowSchool, row.SchoolKey, school.NameZh, school.NameEn, row.RealName, row.Username != ""}, e
}
func (s *Server) me(c fiber.Ctx) error {
	id, e := s.userID(c)
	if e != nil {
		return e
	}
	if id == "" {
		return c.JSON(fiber.Map{"user": nil})
	}
	p, e := s.profile(c.Context(), id)
	if e != nil {
		return e
	}
	return c.JSON(fiber.Map{"user": p})
}

var handleRE = regexp.MustCompile(`^[a-z0-9_]{3,32}$`)

func (s *Server) updateMe(c fiber.Ctx) error {
	id, e := s.require(c, false)
	if e != nil {
		return e
	}
	var in struct {
		Username, DisplayName string
		ShowSchool            bool
	}
	if e := readJSON(c, &in); e != nil {
		return e
	}
	in.DisplayName = strings.TrimSpace(in.DisplayName)
	if !handleRE.MatchString(in.Username) || in.DisplayName == "" || utf8.RuneCountInString(in.DisplayName) > 80 {
		return fiber.NewError(400, "invalid_profile")
	}
	e = s.q.UpdateProfile(c.Context(), db.UpdateProfileParams{ID: id, Username: in.Username, DisplayName: in.DisplayName, ShowSchool: in.ShowSchool})
	if e != nil {
		return e
	}
	return s.me(c)
}
func (s *Server) listSessions(c fiber.Ctx) error {
	id, e := s.require(c, false)
	if e != nil {
		return e
	}
	sessions, e := s.activeSessions(c.Context(), id, c.Cookies(sessionCookie))
	if e != nil {
		return e
	}
	return c.JSON(sessions)
}
func (s *Server) activeSessions(ctx context.Context, id, cookie string) ([]fiber.Map, error) {
	keys, e := s.kv.ZRangeByScore(ctx, "mwu:sessions:"+id, &redis.ZRangeBy{Min: strconv.FormatInt(time.Now().Unix(), 10), Max: "+inf"}).Result()
	if e != nil {
		return nil, e
	}
	out := []fiber.Map{}
	current := digest(cookie)
	for _, key := range keys {
		b, e := s.kv.Get(ctx, "mwu:session:"+key).Bytes()
		if errors.Is(e, redis.Nil) {
			continue
		}
		if e != nil {
			return nil, e
		}
		var sess session
		if e := json.Unmarshal(b, &sess); e != nil {
			return nil, e
		}
		out = append(out, fiber.Map{"id": key, "current": key == current, "userAgent": sess.UserAgent, "createdAt": sess.CreatedAt})
	}
	return out, nil
}
func (s *Server) removeSession(c fiber.Ctx, id, key string) error {
	index := "mwu:sessions:" + id
	// Delete only when this session belongs to the caller. Keep both keys in sync.
	script := redis.NewScript(`if redis.call('zrem',KEYS[1],ARGV[1]) == 1 then redis.call('del',KEYS[2]); return 1 end return 0`)
	return script.Run(c.Context(), s.kv, []string{index, "mwu:session:" + key}, key).Err()
}
func (s *Server) revokeSession(c fiber.Ctx) error {
	id, e := s.require(c, false)
	if e != nil {
		return e
	}
	key := c.Params("id")
	if len(key) != 64 {
		return fiber.NewError(400, "invalid_session")
	}
	if e = s.removeSession(c, id, key); e != nil {
		return e
	}
	if key == digest(c.Cookies(sessionCookie)) {
		s.cookie(c, sessionCookie, "", "/", -time.Hour)
	}
	return c.SendStatus(204)
}
func (s *Server) logout(c fiber.Ctx) error {
	id, e := s.userID(c)
	if e != nil {
		return e
	}
	if id != "" {
		if e := s.removeSession(c, id, digest(c.Cookies(sessionCookie))); e != nil {
			return e
		}
	}
	s.cookie(c, sessionCookie, "", "/", -time.Hour)
	return c.SendStatus(204)
}
