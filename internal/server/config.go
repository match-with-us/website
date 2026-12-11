package server

import (
	"bytes"
	"errors"
	"fmt"
	"net/url"
	"os"
	"regexp"
	"slices"
	"strings"

	"go.yaml.in/yaml/v3"
)

type School struct {
	Key          string   `yaml:"key" json:"key"`
	NameZh       string   `yaml:"name_zh" json:"nameZh"`
	NameEn       string   `yaml:"name_en" json:"nameEn"`
	Issuer       string   `yaml:"issuer" json:"-"`
	ClientID     string   `yaml:"client_id" json:"-"`
	ClientSecret string   `yaml:"client_secret" json:"-"`
	Scopes       []string `yaml:"scopes" json:"-"`
	NameClaim    string   `yaml:"name_claim" json:"-"`
}
type SocialLink struct {
	Label string `yaml:"label" json:"label"`
	URL   string `yaml:"url" json:"url"`
}
type Config struct {
	Listen      string       `yaml:"listen"`
	PublicURL   string       `yaml:"public_url"`
	DatabaseURL string       `yaml:"database_url"`
	RedisURL    string       `yaml:"redis_url"`
	Schools     []School     `yaml:"schools"`
	SocialLinks []SocialLink `yaml:"social_links"`
	Development bool         `yaml:"development"`
}

var schoolKey = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,62}$`)
var envRef = regexp.MustCompile(`\$\{[A-Za-z_][A-Za-z0-9_]*\}`)

func ReadConfig(path string) (Config, error) {
	c := Config{Listen: ":8080", Schools: []School{}, SocialLinks: []SocialLink{}}
	data, err := os.ReadFile(path)
	if err != nil {
		return c, err
	}
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true)
	if err := dec.Decode(&c); err != nil {
		return c, err
	}
	// Expand only explicit references. A literal dollar in a credential remains valid.
	expand := func(fields ...*string) error {
		for _, field := range fields {
			var missing string
			*field = envRef.ReplaceAllStringFunc(*field, func(ref string) string {
				key := ref[2 : len(ref)-1]
				value, ok := os.LookupEnv(key)
				if !ok {
					missing = key
				}
				return value
			})
			if missing != "" {
				return fmt.Errorf("environment variable %s is unset", missing)
			}
		}
		return nil
	}
	if err := expand(&c.DatabaseURL, &c.RedisURL, &c.PublicURL); err != nil {
		return c, err
	}
	c.PublicURL = strings.TrimRight(c.PublicURL, "/")
	if c.DatabaseURL == "" || c.RedisURL == "" {
		return c, errors.New("database_url and redis_url are required")
	}
	base, e := url.Parse(c.PublicURL)
	if e != nil || !validHTTP(c.PublicURL) || base.Path != "" || base.RawQuery != "" || base.Fragment != "" || (!c.Development && base.Scheme != "https") {
		return c, errors.New("public_url must be an absolute origin (HTTPS in production)")
	}
	keys := map[string]bool{}
	issuers := map[string]bool{}
	for i := range c.Schools {
		s := &c.Schools[i]
		if err := expand(&s.ClientID, &s.ClientSecret, &s.Issuer); err != nil {
			return c, err
		}
		if len(s.Scopes) == 0 {
			s.Scopes = []string{"openid", "profile"}
		}
		s.Scopes = slices.DeleteFunc(s.Scopes, func(scope string) bool { return scope == "offline_access" })
		for _, scope := range s.Scopes {
			if len(strings.Fields(scope)) != 1 || strings.TrimSpace(scope) != scope {
				return c, fmt.Errorf("invalid OIDC scope for school %q", s.Key)
			}
		}
		issuer, err := url.Parse(s.Issuer)
		if err != nil || !validHTTP(s.Issuer) || issuer.RawQuery != "" || issuer.Fragment != "" || (!c.Development && issuer.Scheme != "https") {
			return c, fmt.Errorf("invalid issuer for school %q", s.Key)
		}
		if !schoolKey.MatchString(s.Key) || keys[s.Key] || issuers[s.Issuer] || s.ClientID == "" || s.ClientSecret == "" || !slices.Contains(s.Scopes, "openid") || s.NameZh == "" || s.NameEn == "" {
			return c, fmt.Errorf("invalid or duplicate OIDC school %q", s.Key)
		}
		keys[s.Key] = true
		issuers[s.Issuer] = true
	}
	for _, s := range c.SocialLinks {
		if !validHTTP(s.URL) {
			return c, errors.New("invalid social link URL")
		}
	}
	return c, nil
}
func validHTTP(raw string) bool {
	u, e := url.ParseRequestURI(raw)
	return e == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != "" && u.User == nil && !strings.ContainsAny(raw, "\r\n\\")
}
