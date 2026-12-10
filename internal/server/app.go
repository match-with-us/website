package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/match-with-us/website/internal/store/db"
	"github.com/redis/go-redis/v9"
)

type Server struct {
	lifetime context.Context
	Config   Config
	pool     *pgxpool.Pool
	kv       *redis.Client
	q        *db.Queries
	schools  map[string]School
}

func Open(ctx context.Context, config Config) (*Server, error) {
	pool, e := pgxpool.New(ctx, config.DatabaseURL)
	if e != nil {
		return nil, e
	}
	opts, e := redis.ParseURL(config.RedisURL)
	if e != nil {
		pool.Close()
		return nil, e
	}
	opts.ContextTimeoutEnabled = true
	s := &Server{lifetime: ctx, Config: config, pool: pool, kv: redis.NewClient(opts), q: db.New(pool), schools: map[string]School{}}
	for _, school := range config.Schools {
		s.schools[school.Key] = school
	}
	if e := s.health(ctx); e != nil {
		s.Close()
		return nil, e
	}
	return s, nil
}
func (s *Server) Close() { s.pool.Close(); _ = s.kv.Close() }
func (s *Server) health(ctx context.Context) error {
	if err := s.pool.Ping(ctx); err != nil {
		return err
	}
	return s.kv.Ping(ctx).Err()
}
func errorResponse(c fiber.Ctx, err error) error {
	code, message := 500, "internal_error"
	var requestErr *fiber.Error
	var pgErr *pgconn.PgError
	switch {
	case errors.As(err, &requestErr):
		code = requestErr.Code
		message = requestErr.Message
	case errors.Is(err, pgx.ErrNoRows):
		code, message = 404, "not_found"
	case errors.Is(err, context.DeadlineExceeded):
		code, message = 504, "request_timeout"
	case errors.Is(err, context.Canceled):
		code, message = 503, "unavailable"
	case errors.As(err, &pgErr) && pgErr.Code == "23505":
		code, message = 409, "conflict"
	case errors.As(err, &pgErr) && (pgErr.Code == "23514" || pgErr.Code == "23503"):
		code, message = 400, "invalid_input"
	default:
		slog.Error("request failed", "method", c.Method(), "path", c.Path(), "error", err)
	}
	c.Set("Cache-Control", "no-store")
	return c.Status(code).JSON(fiber.Map{"error": message})
}
func (s *Server) App() *fiber.App {
	app := fiber.New(fiber.Config{ErrorHandler: errorResponse, Immutable: true, BodyLimit: 512 * 1024, ReadTimeout: 15 * time.Second})
	// Fiber's default Context is context.Background. Bind dependent requests
	// to server shutdown and a deadline, including database lock waits.
	app.Use(func(c fiber.Ctx) error {
		ctx, cancel := context.WithTimeout(s.lifetime, 30*time.Second)
		defer cancel()
		c.SetContext(ctx)
		return c.Next()
	})
	app.Get("/healthz", func(c fiber.Ctx) error {
		if e := s.health(c.Context()); e != nil {
			return fiber.NewError(503, "unavailable")
		}
		return c.SendString("ok")
	})
	api := app.Group("/api/v1", func(c fiber.Ctx) error {
		c.Set("Cache-Control", "private, no-store")
		switch c.Method() {
		case "GET", "HEAD", "OPTIONS":
		default:
			if origin := c.Get("Origin"); (origin != "" && origin != s.Config.PublicURL) || c.Get("Sec-Fetch-Site") == "cross-site" {
				return fiber.NewError(403, "invalid_origin")
			}
		}
		return c.Next()
	})
	api.Get("/site", func(c fiber.Ctx) error { return c.JSON(fiber.Map{"socialLinks": s.Config.SocialLinks}) })
	api.Get("/auth/providers", func(c fiber.Ctx) error { return c.JSON(s.Config.Schools) })
	api.Get("/auth/login/:key", s.login)
	api.Get("/auth/callback/:key", s.callback)
	api.Post("/auth/logout", s.logout)
	api.Get("/me", s.me)
	api.Patch("/me", s.updateMe)
	api.Get("/me/sessions", s.listSessions)
	api.Delete("/me/sessions/:id", s.revokeSession)
	api.Get("/tags", s.dictionary)
	api.Get("/calendar", s.calendar)
	api.Get("/competitions", s.list)
	api.Post("/competitions", s.save)
	api.Get("/competitions/:id", s.detail)
	api.Put("/competitions/:id", s.save)
	api.Put("/competitions/:id/withdrawal", s.withdraw)
	api.Delete("/competitions/:id/withdrawal", s.withdraw)
	api.Put("/competitions/:id/follow", s.follow)
	api.Delete("/competitions/:id/follow", s.follow)
	app.Use("/api", func(c fiber.Ctx) error { return fiber.NewError(404, "not_found") })
	app.Get("/*", s.web)
	return app
}
func readJSON(c fiber.Ctx, dst any) error {
	if strings.TrimSpace(strings.Split(c.Get("Content-Type"), ";")[0]) != "application/json" {
		return fiber.NewError(http.StatusUnsupportedMediaType, "expected_json")
	}
	if err := json.Unmarshal(c.Body(), dst); err != nil {
		return fiber.NewError(400, "invalid_json")
	}
	return nil
}
func pathID(c fiber.Ctx) (string, error) {
	id, e := uuid.Parse(c.Params("id"))
	if e != nil {
		return "", fiber.NewError(404, "not_found")
	}
	return id.String(), nil
}
func (s *Server) Moderate(ctx context.Context, id string, hidden bool) error {
	if _, e := uuid.Parse(id); e != nil {
		return fmt.Errorf("invalid competition UUID")
	}
	n, e := s.q.ModerateCompetition(ctx, db.ModerateCompetitionParams{ID: id, Hidden: hidden})
	if e == nil && n == 0 {
		return pgx.ErrNoRows
	}
	return e
}
