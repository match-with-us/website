import { expect, test } from "bun:test";
import { openSql, redisSocketOptions } from "../../web/src/server/db";

test("PostgreSQL uses the requested socket directory and port instead of localhost", async () => {
	const sql = openSql(
		"postgresql:///events?host=%2Frun%2Fpostgresql&port=5433&user=editor",
	);
	try {
		expect(sql.options.path).toBe("/run/postgresql/.s.PGSQL.5433");
		expect(sql.options.database).toBe("events");
	} finally {
		await sql.end();
	}
	expect(() => openSql("unix:///run/postgresql")).toThrow("PostgreSQL URL");
});

test("Valkey sockets preserve ACL credentials, escaped filenames and the selected database", () => {
	expect(
		redisSocketOptions(
			"unix:///run/valkey/app%20db.sock?username=app&password=p%2B%26%23%40&db=3",
		),
	).toEqual({
		path: "/run/valkey/app db.sock",
		username: "app",
		password: "p+&#@",
		db: 3,
	});
	expect(redisSocketOptions("unix:///run/valkey/kv.sock")).toMatchObject({
		path: "/run/valkey/kv.sock",
		db: 0,
	});
});

test("invalid socket options fail without revealing credentials or selecting another endpoint", () => {
	for (const dsn of [
		"unix://localhost/kv.sock",
		"unix:///",
		"unix:///kv.sock?db=1&db=2",
		"unix:///kv.sock?db=-1",
		"unix:///kv.sock?user=app",
		"unix:///kv.sock?password=secret#suffix",
		"unix:///kv.sock?password=secret%xx",
	]) {
		expect(() => redisSocketOptions(dsn)).toThrow(
			/^Invalid Valkey socket URL(?!.*secret)/,
		);
	}
});
