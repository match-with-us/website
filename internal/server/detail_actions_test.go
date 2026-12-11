package server

import (
	"encoding/xml"
	"io"
	"io/fs"
	"net/url"
	"os"
	"reflect"
	"strings"
	"testing"
)

func TestDetailActionsBeforeJavaScript(t *testing.T) {
	source := os.DirFS("../../web/dist/client")
	if _, err := fs.Stat(source, "views.json"); os.IsNotExist(err) {
		t.Skip("build web assets to check compiled component views")
	}
	renderers, err := loadRenderers(source)
	if err != nil {
		t.Fatal(err)
	}
	const path = "/competition/example"
	const registration = "https://example.org/register"
	returnQuery := "?returnTo=" + url.QueryEscape(path+"?from=directory")
	member := &Profile{ID: "member", Complete: true}
	owner := &Profile{ID: "author", Complete: true}
	type action struct{ label, href string }
	register := action{"detail.register", registration}
	follow := action{"detail.follow", ""}
	unfollow := action{"detail.unfollow", ""}
	edit := action{"editor.edit", path + "/edit"}
	withdraw := action{"detail.withdraw", ""}
	republish := action{"detail.republish", ""}
	cases := []struct {
		name                           string
		viewer                         *Profile
		followed, withdrawn, moderated bool
		registration                   string
		want                           []action
	}{
		{"visitor", nil, false, false, false, registration, []action{register, {"detail.follow", "/login" + returnQuery}}},
		{"needs profile", &Profile{ID: "new"}, false, false, false, "", []action{{"detail.follow", "/settings/profile" + returnQuery}}},
		{"member", member, false, false, false, "", []action{follow}},
		{"follower", member, true, false, false, "", []action{unfollow}},
		{"author", owner, false, false, false, registration, []action{register, follow, edit, withdraw}},
		{"withdrawn", owner, true, true, false, registration, []action{register, edit, republish}},
		{"moderated", owner, false, false, true, "", []action{edit, withdraw}},
	}
	for _, lang := range []string{"en", "zh-CN"} {
		r := renderers[lang+"/system"]
		for _, c := range cases {
			t.Run(lang+"/"+c.name, func(t *testing.T) {
				model := documentModel{
					User: c.viewer, Path: path, Query: url.Values{"from": {"directory"}}, LoginURL: "/login" + returnQuery,
					Item: &Competition{ID: "example", Author: Author{ID: "author"}, Followed: c.followed, Withdrawn: c.withdrawn, Moderated: c.moderated, CompetitionInput: CompetitionInput{RegistrationURL: c.registration}},
				}
				page, err := r.render("detail-actions", model)
				if err != nil {
					t.Fatal(err)
				}
				reader := xml.NewDecoder(strings.NewReader(string(page)))
				reader.Strict = false
				var got []action
				for {
					token, err := reader.Token()
					if err == io.EOF {
						break
					}
					if err != nil {
						t.Fatal(err)
					}
					start, ok := token.(xml.StartElement)
					if !ok || (start.Name.Local != "a" && start.Name.Local != "button") {
						continue
					}
					attrs := map[string]string{}
					for _, attr := range start.Attr {
						attrs[attr.Name.Local] = attr.Value
					}
					var label string
					if err := reader.DecodeElement(&label, &start); err != nil {
						t.Fatal(err)
					}
					_, disabled := attrs["disabled"]
					if !strings.Contains(attrs["class"], "group/button") || disabled != (start.Name.Local == "button") {
						t.Errorf("unexpected styling or activation for %q", label)
					}
					got = append(got, action{label, attrs["href"]})
				}
				var want []action
				for _, a := range c.want {
					want = append(want, action{r.messages[a.label], a.href})
				}
				if !reflect.DeepEqual(got, want) {
					t.Errorf("actions = %v, want %v", got, want)
				}
			})
		}
	}
}
