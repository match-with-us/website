import { expect, test } from "bun:test";
import { parseConfig } from "../../web/src/server/config";

test("the footer fills configured community destinations without adding placeholders to the site API", () => {
	const site = parseConfig(`
public_url: https://app.test
database_url: postgres://localhost/test
redis_url: redis://localhost:6379
social_links:
  - { label: " DISCORD ", url: "https://discord.example/campus" }
  - { label: "Mastodon", url: "https://example.social/@campus" }
`);
	expect(site.communityLinks).toEqual([
		{ label: "X", url: "" },
		{ label: "Discord", url: "https://discord.example/campus" },
		{ label: "Mastodon", url: "https://example.social/@campus" },
	]);
	expect(site.socialLinks).toHaveLength(2);
});
