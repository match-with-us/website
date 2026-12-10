import { expect, test } from "bun:test";
import type { Competition } from "../../web/src/lib/api";
import {
	endpointInput,
	localDay,
	makeEndpoint,
	nextStatusRefresh,
} from "../../web/src/lib/time";

const fixture: Competition = {
	id: "test",
	title: "Single-day competition",
	summary: "Summary",
	organizer: "Host",
	timezone: "America/New_York",
	start: { date: "2027-03-14" },
	end: { date: "2027-03-14" },
	status: "ongoing",
	notes: "",
	registrationUrl: "",
	sources: [],
	tags: { type: [], discipline: [] },
	author: { id: "owner", username: "author", displayName: "Author" },
	followed: false,
	moderated: false,
	withdrawn: false,
	createdAt: "2027-03-01T00:00:00Z",
};

test("an all-day event ends at the next local midnight across the spring DST change", () => {
	const beforeEnd = Date.parse("2027-03-15T03:59:59Z");
	expect(nextStatusRefresh([fixture], beforeEnd)).toBe(1100);
	expect(nextStatusRefresh([fixture], beforeEnd - 60_000)).toBe(30_000);
});

test("precise starts are stored as instants and marked on the Shanghai calendar", () => {
	const start = makeEndpoint("2027-03-31T18:00", true, "America/New_York");
	expect(start).toEqual({ at: "2027-03-31T22:00:00.000Z" });
	expect(endpointInput(start, "America/New_York")).toBe("2027-03-31T18:00:00");
	expect(localDay(new Date("2027-03-31T22:00:00Z"))).toBe("2027-04-01");
	expect(
		nextStatusRefresh(
			[{ ...fixture, status: "upcoming", start }],
			Date.parse("2027-03-31T21:59:58Z"),
		),
	).toBe(2100);
});
