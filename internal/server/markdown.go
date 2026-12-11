package server

import (
	"bytes"
	"html"
	"html/template"
	"net/url"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/text"
)

var articles = goldmark.New(goldmark.WithExtensions(extension.GFM))

// Match react-markdown's protocol policy for published articles and editor previews.
func articleURL(value []byte) []byte {
	u, err := url.Parse(strings.TrimSpace(html.UnescapeString(string(value))))
	if err == nil {
		switch strings.ToLower(u.Scheme) {
		case "", "http", "https", "irc", "ircs", "mailto", "xmpp":
			return value
		}
	}
	return nil
}

func renderMarkdown(source string) template.HTML {
	data := []byte(source)
	doc := articles.Parser().Parse(text.NewReader(data))
	var disabled []*ast.AutoLink
	_ = ast.Walk(doc, func(n ast.Node, entering bool) (ast.WalkStatus, error) {
		if entering {
			switch n := n.(type) {
			case *ast.Link:
				n.Destination = articleURL(n.Destination)
			case *ast.Image:
				n.Destination = articleURL(n.Destination)
			case *ast.AutoLink:
				if articleURL(n.URL(data)) == nil {
					disabled = append(disabled, n)
				}
			}
		}
		return ast.WalkContinue, nil
	})
	for _, link := range disabled {
		link.Parent().ReplaceChild(link.Parent(), link, ast.NewString(link.Label(data)))
	}
	var out bytes.Buffer
	// Goldmark omits raw HTML by default and escapes all text.
	if err := articles.Renderer().Render(&out, data, doc); err != nil {
		return template.HTML(template.HTMLEscapeString(source))
	}
	return template.HTML(out.String())
}
