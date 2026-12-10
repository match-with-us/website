package server

import (
	"errors"
	"html"
	"io/fs"
	"mime"
	"path"
	"regexp"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/match-with-us/website/internal/web"
)

var pageTitle = regexp.MustCompile(`(?is)<title(?:\s[^>]*)?>.*?</title>`)
var shareMeta = regexp.MustCompile(`(?i)<meta\s+[^>]*(?:name|property)\s*=\s*["'](?:description|og:title|og:description|og:type|og:url)["'][^>]*>`)

func withShareMetadata(shell, title, summary, canonical string) string {
	shell = pageTitle.ReplaceAllString(shell, "")
	shell = shareMeta.ReplaceAllString(shell, "")
	title = html.EscapeString(title)
	summary = html.EscapeString(summary)
	canonical = html.EscapeString(canonical)
	metadata := `<title>` + title + ` · Match with Us</title><meta name="description" content="` + summary +
		`"><meta property="og:title" content="` + title + `"><meta property="og:description" content="` + summary +
		`"><meta property="og:type" content="website"><meta property="og:url" content="` + canonical + `">`
	return strings.Replace(shell, "</head>", metadata+"</head>", 1)
}
func (s *Server) web(c fiber.Ctx) error {
	pathname := c.Path()
	name := strings.TrimPrefix(pathname, "/")
	files := web.Assets()
	if name != "" && fs.ValidPath(name) && !strings.HasPrefix(path.Base(name), ".") {
		if content, e := fs.ReadFile(files, name); e == nil {
			mimeType := mime.TypeByExtension(path.Ext(name))
			if mimeType == "" {
				mimeType = "application/octet-stream"
			}
			c.Set("Content-Type", mimeType)
			if strings.HasPrefix(name, "assets/") {
				c.Set("Cache-Control", "public, max-age=31536000, immutable")
			}
			return c.Send(content)
		} else if !errors.Is(e, fs.ErrNotExist) && path.Ext(name) != "" {
			return e
		}
	}
	if path.Ext(name) != "" || strings.HasPrefix(name, "assets/") || strings.HasPrefix(name, "fonts/") {
		return fiber.NewError(404, "not_found")
	}
	raw, e := fs.ReadFile(files, "_shell.html")
	if errors.Is(e, fs.ErrNotExist) {
		raw, e = fs.ReadFile(files, "index.html")
	}
	if e != nil {
		return fiber.NewError(503, "frontend_build_required")
	}
	shell := string(raw)
	parts := strings.Split(strings.Trim(pathname, "/"), "/")
	if len(parts) == 2 && parts[0] == "competition" && parts[1] != "new" {
		id, e := uuid.Parse(parts[1])
		if e != nil {
			return fiber.NewError(404, "not_found")
		}
		viewer, e := s.userID(c)
		if e != nil {
			return e
		}
		var title, summary string
		var public bool
		e = s.pool.QueryRow(c.Context(), `SELECT title,summary,withdrawn_at IS NULL AND moderated_at IS NULL
			FROM competitions WHERE id=$1 AND ((withdrawn_at IS NULL AND moderated_at IS NULL)
			OR author_id=nullif($2,'')::uuid)`, id.String(), viewer).Scan(&title, &summary, &public)
		if e != nil {
			return e
		}
		if public {
			shell = withShareMetadata(shell, title, summary, s.Config.PublicURL+"/competition/"+id.String())
		}
	}
	c.Set("Content-Type", "text/html; charset=utf-8")
	c.Set("Cache-Control", "no-store")
	return c.SendString(shell)
}
