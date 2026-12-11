import { expect, test } from "bun:test";
import type { Competition } from "../../web/src/lib/api";
import {
	endpointInput,
	formatZoneOffset,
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

test("time zone choices show the event's seasonal offset, including fractional offsets", () => {
  const summer = new Date("2027-07-01T12:00:00Z");
  const winter = new Date("2027-01-01T12:00:00Z");
  expect(formatZoneOffset("America/New_York", summer)).toBe("UTC-04:00");
  expect(formatZoneOffset("America/New_York", winter)).toBe("UTC-05:00");
  expect(formatZoneOffset("Asia/Kathmandu", winter)).toBe("UTC+05:45");
  expect(formatZoneOffset("UTC", winter)).toBe("UTC+00:00");
});

test("localized date segments must still form a real calendar date", () => {
  expect(makeEndpoint("2028-02-29", false, "Asia/Shanghai")).toEqual({date:"2028-02-29"});
  expect(() => makeEndpoint("2027-02-29", false, "Asia/Shanghai")).toThrow();
});
