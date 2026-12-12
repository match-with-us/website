import { expect, test } from "bun:test";
import { parseCompetition } from "../../web/src/server/competition-input";

const draft = {
	title: "  Invitation ",
	summary: "Details",
	organizer: "Club",
	start: { at: "2027-04-30T15:30:00.123456Z" },
	end: { at: "2027-05-01T00:00:00+08:00" },
	tags: { discipline: ["cs"], type: ["research"] },
	sources: [{ url: "https://example.test/rules" }],
};

test("publication accepts only unambiguous instants and supplies the documented timezone", () => {
	expect(parseCompetition(draft)).toMatchObject({
		title: "Invitation",
		start: draft.start,
		timezone: "Asia/Shanghai",
	});
	for (const start of [
		{ date: "2027-04-30" },
		{ at: "2027-04-30T15:30:00" },
		{ ...draft.start, date: "2027-04-30" },
		{ at: "2027-02-29T15:30:00Z" },
		{ at: "2027-04-30T15:30:00+16:00" },
	]) {
		expect(() => parseCompetition({ ...draft, start })).toThrow(
			"invalid_period",
		);
	}
	expect(() => parseCompetition({ ...draft, timezone: "Local" })).toThrow(
		"invalid_timezone",
	);
});

test("publication rejects credentialed or non-web sources, oversized lists and derived tags", () => {
	for (const sources of [
		[{ url: "https://user@host.test" }],
		[{ url: "file:///rules" }],
		Array(33).fill(draft.sources[0]),
	]) {
		expect(() => parseCompetition({ ...draft, sources })).toThrow(
			"invalid_links",
		);
	}
	for (const tags of [
		{ ...draft.tags, status: ["ended"] },
		{ ...draft.tags, discipline: ["cs", "cs"] },
	]) {
		expect(() => parseCompetition({ ...draft, tags })).toThrow("invalid_tags");
	}
});
