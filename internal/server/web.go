package server

import (
	"errors"
	"fmt"
	"html/template"
	"io/fs"
	"log/slog"
	"mime"
	"net/url"
	"path"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/match-with-us/website/internal/web"
)

var documentAssets = sync.OnceValues(func() (template.HTML, error) {
	content, e := fs.ReadFile(web.Assets(), "index.html")
	if e != nil {
		return "", e
	}
	tags := regexp.MustCompile(`<(?:script\b[^>]*\bsrc="/assets/[^"]+"[^>]*></script>|link\b[^>]*\bhref="/assets/[^"]+"[^>]*>)`).FindAllString(string(content), -1)
	if len(tags) == 0 {
		return "", errors.New("missing bundled document assets")
	}
	return template.HTML(strings.Join(tags, "\n")), nil
})

var documentAliases = map[string]string{
	"/profile":  "/settings/profile",
	"/setting":  "/settings/security",
	"/settings": "/settings/profile",
}

var descriptionMessages = map[string]string{
	"landing":   "home.introduction",
	"login":     "account.chooseSchool",
	"directory": "directory.description",
	"dashboard": "home.dashboardDescription",
	"privacy":   "policy.privacy",
	"terms":     "policy.terms",
}

var titleMessages = map[string]string{
	"directory":            "detail.directory",
	"dashboard":            "home.dashboard",
	"login":                "account.signIn",
	"editor":               "editor.create",
	"forum":                "navigation.forum",
	"settings-profile":     "navigation.profile",
	"settings-security":    "navigation.security",
	"settings-preferences": "navigation.preferences",
	"privacy":              "policy.privacy",
	"terms":                "policy.terms",
	"error-404":            "common.notFound",
	"error-403":            "common.accessDenied",
	"error-400":            "common.badRequest",
	"error-service":        "common.serviceError",
}

func isDocumentAsset(name string) bool {
	return fs.ValidPath(name) && (strings.HasPrefix(name, "assets/") ||
		strings.HasPrefix(name, "font-licenses/") || strings.HasPrefix(name, "licenses/") ||
		name == "favicon.ico" || name == "robots.txt")
}

func (s *Server) web(c fiber.Ctx) error {
	p := strings.TrimSuffix(c.Path(), "/")
	if p == "" {
		p = "/"
	}
	name := strings.TrimPrefix(p, "/")
	if isDocumentAsset(name) {
		content, err := fs.ReadFile(web.Assets(), name)
		if err != nil {
			return fiber.ErrNotFound
		}
		c.Set("Content-Type", mime.TypeByExtension(path.Ext(name)))
		if strings.HasPrefix(name, "assets/") {
			c.Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		return c.Send(content)
	}
	if strings.HasPrefix(name, "assets/") || strings.HasPrefix(name, "fonts/") {
		return fiber.ErrNotFound
	}
	lang, theme := documentPreferences(c)
	r, err := documentRenderer(lang, theme)
	if err != nil {
		slog.Error("load document templates", "error", err)
		return fiber.NewError(503, "frontend_build_required")
	}
	c.Set("Cache-Control", "private, no-store")
	c.Vary("Cookie", "Accept-Language")
	c.Set("Content-Language", lang)
	rawQuery := string(c.Request().URI().QueryString())
	query, queryErr := url.ParseQuery(rawQuery)
	if dst, ok := documentAliases[p]; ok {
		if rawQuery != "" {
			dst += "?" + rawQuery
		}
		return redirect(c, dst)
	}
	here := p
	if rawQuery != "" {
		here += "?" + rawQuery
	}
	d := documentModel{
		messages: r.messages,
		Lang:     lang, Theme: theme, Path: p,
		LoginURL: "/login?returnTo=" + url.QueryEscape(here),
		ReturnTo: localPath(query.Get("returnTo")),
		Query:    query, Search: query.Get("q"),
		Canonical: s.Config.PublicURL + p,
		Links:     s.Config.SocialLinks, Schools: s.Config.Schools,
		Status: 200, State: documentState{Resources: map[string]any{}},
	}
	d.dates(time.Now())
	d.Assets, err = documentAssets()
	if err != nil {
		if !s.Config.Development {
			return fiber.NewError(503, "frontend_build_required")
		}
		d.Assets = `<script type="module" src="/src/document/client.tsx"></script>`
	}
	d.Assets = template.HTML("<!--assets-->" + string(d.Assets) + "<!--/assets-->")
	id, err := s.userID(c)
	if err == nil && id != "" {
		var user Profile
		user, err = s.profile(c.Context(), id)
		if err == nil {
			d.User = &user
			d.Noindex = true
		}
	}
	d.State.Resources["/me"] = fiber.Map{"user": d.User}
	d.State.Resources["/site"] = fiber.Map{"socialLinks": s.Config.SocialLinks}
	privateDirectory := p == "/competition" && (query.Get("scope") == "personal" || query.Get("scope") == "authored")
	if err == nil && (needsAccount(p) || privateDirectory) {
		if d.User == nil {
			return redirect(c, d.LoginURL)
		}
		if !d.User.Complete && p != "/settings/profile" {
			return redirect(c, "/settings/profile?returnTo="+url.QueryEscape(here))
		}
	}
	if err == nil && p == "/login" && d.User != nil {
		dst := d.ReturnTo
		if !d.User.Complete {
			dst = "/settings/profile?returnTo=" + url.QueryEscape(dst)
		}
		return redirect(c, dst)
	}
	page := ""
	if queryErr != nil && err == nil {
		err = fiber.NewError(400, "invalid_query")
	}
	if err == nil {
		page, err = s.loadPage(c, &d)
	}
	if err != nil {
		d.Status = documentError(err)
		d.Noindex = true
		if d.Status >= 500 {
			slog.Error("read document", "path", p, "error", err)
		}
		page = "error-" + fmt.Sprint(d.Status)
		if r.t.Lookup(page) == nil {
			page = "error-service"
		}
	}
	d.Description = r.messages[descriptionMessages[page]]
	d.Title = r.messages[titleMessages[page]]
	if d.Item != nil && d.Status == 200 {
		if page == "detail" {
			d.Title = d.Item.Title
			d.Description = d.Item.Summary
		} else if page == "editor" {
			d.Title = r.messages["editor.edit"]
		}
	}
	if d.Title == "" {
		d.Title = "Match with Us"
	} else {
		d.Title += " · Match with Us"
	}
	if d.Description == "" {
		d.Description = d.Title
	}
	if p == "/competition" && len(d.Query) > 0 {
		d.Noindex = true
	}
	d.Content, err = r.render(page, &d)
	if err != nil {
		return fmt.Errorf("render page %s: %w", page, err)
	}
	if d.User != nil {
		nav := "workspace-home"
		for _, section := range []string{"competition", "forum", "settings"} {
			if strings.HasPrefix(p, "/"+section) {
				nav = "workspace-" + section
				break
			}
		}
		d.Navigation, err = r.render(nav, &d)
		if err != nil {
			return err
		}
	}
	body, err := r.render("document", &d)
	if err != nil {
		return fmt.Errorf("render document: %w", err)
	}
	c.Status(d.Status).Set("Content-Type", "text/html; charset=utf-8")
	return c.SendString(string(body))
}
