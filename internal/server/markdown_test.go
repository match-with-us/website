package server

import (
	"strings"
	"testing"
)

func TestArticleRendering(t *testing.T) {
	source := "## 校赛\n\n| Day | Time |\n| --- | --- |\n| Fri | 9 |\n\n[Rules](https://example.org/rules)\n\n<custom:example> ![x](data:text/plain,hello)\n\n<strong onclick='event()'>raw</strong>"
	got := string(renderMarkdown(source))
	for _, present := range []string{"<h2>校赛</h2>", "<table>", "<td>Fri</td>", `href="https://example.org/rules"`, "custom:example"} {
		if !strings.Contains(got, present) {
			t.Errorf("missing %s: %s", present, got)
		}
	}
	for _, raw := range []string{"onclick=", `href="custom:`, `src="data:`} {
		if strings.Contains(got, raw) {
			t.Errorf("unexpected markup %s", raw)
		}
	}
}
