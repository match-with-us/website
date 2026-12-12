import { expect, test } from "bun:test";
import {
	endpointInput,
	formatZoneOffset,
	localDay,
	makeEndpoint,
	nextStatusRefresh,
} from "../../web/src/lib/time";

test("event midnight and Shanghai calendar day are calculated in their respective zones", () => {
	const zone = "America/New_York";
	const start = makeEndpoint("2027-03-31T18:00", zone);
	expect(start.at).toBe("2027-03-31T22:00:00.000Z");
	expect(endpointInput(start, zone)).toBe("2027-03-31T18:00:00");
	expect(localDay(new Date(start.at))).toBe("2027-04-01");
	const end = makeEndpoint("2027-04-01T00:00:00", zone);
	expect(end.at).toBe("2027-04-01T04:00:00.000Z");
	expect(
		nextStatusRefresh(
			[{ status: "upcoming", start, end }],
			Date.parse(start.at) - 2000,
		),
	).toBe(2100);
	expect(
		nextStatusRefresh(
			[{ status: "ongoing", start, end }],
			Date.parse(end.at) - 1000,
		),
	).toBe(1100);
});

test("unchanged instants retain fractional seconds and either occurrence of a repeated hour", () => {
	const zone = "America/New_York";
	const wall = "2025-11-02T01:30:00";
	for (const at of ["2025-11-02T05:30:00.123456Z", "2025-11-02T06:30:00Z"]) {
		expect(makeEndpoint(wall, zone, { at })).toEqual({ at });
	}
	expect(() => makeEndpoint(wall, zone)).toThrow();
	expect(() => makeEndpoint("2025-03-09T02:30:00", zone)).toThrow();
	expect(() => makeEndpoint("2027-02-29T00:00:00", zone)).toThrow();
});

test("time zone choices show the seasonal and fractional offsets at event time", () => {
	const summer = new Date("2027-07-01T12:00:00Z");
	const winter = new Date("2027-01-01T12:00:00Z");
	expect(formatZoneOffset("America/New_York", summer)).toBe("UTC-04:00");
	expect(formatZoneOffset("America/New_York", winter)).toBe("UTC-05:00");
	expect(formatZoneOffset("Asia/Kathmandu", winter)).toBe("UTC+05:45");
	expect(formatZoneOffset("UTC", winter)).toBe("UTC+00:00");
});
