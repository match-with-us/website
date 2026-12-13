import { expect, test } from "bun:test";
import {
	mcpCompetitionInput,
	parseCompetition,
} from "../../web/src/server/competition-input";

const sample = {
	title: "  Invitation ",
	summary: "Details",
	organizer: "Club",
	start: { at: "2027-04-30T15:30:00.123456Z" },
	end: { at: "2027-05-01T00:00:00+08:00" },
	tags: { discipline: ["cs"], type: ["research"] },
	sources: [{ url: "https://example.test/rules" }],
};

test("publication accepts only unambiguous instants and supplies the documented timezone", () => {
	expect(parseCompetition(sample)).toMatchObject({
		title: "Invitation",
		start: sample.start,
		timezone: "Asia/Shanghai",
	});
	for (const start of [
		{ date: "2027-04-30" },
		{ at: "2027-04-30T15:30:00" },
		{ ...sample.start, date: "2027-04-30" },
		{ at: "2027-02-29T15:30:00Z" },
		{ at: "2027-04-30T15:30:00+16:00" },
	]) {
		expect(() => parseCompetition({ ...sample, start })).toThrow(
			"invalid_period",
		);
	}
	expect(() => parseCompetition({ ...sample, timezone: "Local" })).toThrow(
		"invalid_timezone",
	);
});

test("publication rejects credentialed or non-web sources, oversized lists and derived tags", () => {
	for (const sources of [
		[{ url: "https://user@host.test" }],
		[{ url: "file:///rules" }],
		Array(33).fill(sample.sources[0]),
	]) {
		expect(() => parseCompetition({ ...sample, sources })).toThrow(
			"invalid_links",
		);
	}
	for (const tags of [
		{ ...sample.tags, status: ["ended"] },
		{ ...sample.tags, discipline: ["cs", "cs"] },
	]) {
		expect(() => parseCompetition({ ...sample, tags })).toThrow("invalid_tags");
	}
});

test("registration cutoffs allow an author-selected status until the dates are complete", () => {
	const partial = { ...sample, registrationEnd: sample.start, sources: [] };
	expect(() => parseCompetition(partial)).toThrow("invalid_status");
	expect(
		parseCompetition({ ...partial, manualStatus: "registration" }).manualStatus,
	).toBe("registration");
	expect(
		parseCompetition({
			...partial,
			manualStatus: "ended",
			registrationStart: { at: "2027-04-30T15:30:00.123455Z" },
		}).manualStatus,
	).toBeNull();
	expect(() =>
		parseCompetition({ ...partial, registrationStart: sample.end }),
	).toThrow("invalid_period");
});

test("imports can be incomplete but cannot set publication, override status or supply ownership", () => {
	const partial = { hashtags: ["#ＡＣＭ2026", "acm2026", "＃校赛"] };
	expect(mcpCompetitionInput.parse(partial).hashtags).toEqual([
		"acm2026",
		"校赛",
	]);
	for (const invalid of [
		{},
		{ review: "Private only" },
		{ ...partial, published: true },
		{ ...partial, manualStatus: "registration" },
		{ ...partial, author: "other" },
		{ hashtags: ["#"] },
		{ hashtags: ["one\ntwo"] },
		{ sources: [{ label: "   " }] },
	]) {
		expect(mcpCompetitionInput.safeParse(invalid).success).toBe(false);
	}
});
