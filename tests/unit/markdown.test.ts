import { describe, expect, test } from "bun:test";
import { markAlerts } from "../../web/src/components/markdown/alerts";
import type { Command } from "../../web/src/components/markdown/commands";
import {
	formatSource,
	parseSource,
	type SourceSelection,
	sourceContext,
} from "../../web/src/components/markdown/source";

function edit(s: SourceSelection, command: Command, argument?: string) {
	return formatSource(
		s,
		sourceContext(parseSource(s.value), s),
		command,
		argument,
	);
}

describe("Markdown source toolbar", () => {
	test("alerts wrap complete lines without splitting links or taking the next line", () => {
		const body = "Read [the rules](https://example.test).\nBring **ID**.";
		const value = `Before\n${body}\nAfter`;
		const tip = edit(
			{ value, start: value.indexOf("rules"), end: value.indexOf("After") },
			"insertAlert",
			"tip",
		);
		expect(tip.value).toBe(
			"Before\n\n> [!TIP]\n> Read [the rules](https://example.test).\n> Bring **ID**.\n\nAfter",
		);
		expect(tip.start).toBe(tip.value.indexOf("\n\nAfter"));
		expect(tip.end).toBe(tip.start);
	});
	test("an empty selection places the alert after the current line or on the blank line", () => {
		const at = (value: string, pos: number) =>
			edit({ value, start: pos, end: pos }, "insertAlert", "note").value;
		expect(at("", 0)).toBe("> [!NOTE]\n> ");
		expect(at("**Title**\n\nNext", 4)).toBe(
			"**Title**\n\n> [!NOTE]\n> \n\nNext",
		);
		expect(at("A\n\nB", 2)).toBe("A\n\n> [!NOTE]\n> \n\nB");
		expect(at("A\nB", 3)).toBe("A\nB\n\n> [!NOTE]\n> ");
	});
	test("a horizontal rule at the start of an alert survives setext parsing", () => {
		const rule = edit(
			{ value: "---", start: 0, end: 3 },
			"insertAlert",
			"important",
		);
		const tree = parseSource(rule.value);
		markAlerts(tree, rule.value);
		expect(tree.children[0]).toMatchObject({
			data: { hProperties: { "data-alert": "important" } },
			children: [{ type: "thematicBreak" }],
		});
	});
	test("toggles the selected formatting and keeps the selection", () => {
		const s = { value: "中文 draft", start: 3, end: 8 };
		const bold = edit(s, "bold");
		expect(bold.value).toBe("中文 **draft**");
		expect(edit(bold, "bold")).toEqual(s);
		expect(edit({ value: "a`b", start: 0, end: 3 }, "inlineCode").value).toBe(
			"``a`b``",
		);
	});
	test("table edits preserve surrounding text, alignment and escaped pipes", () => {
		const value =
			"intro\n\n| Name | X |\n| :--- | ---: |\n| a\\|b | point |\n\noutro";
		const pos = value.indexOf("point");
		const cell = { value, start: pos, end: pos };
		const row = edit(cell, "rowAfter");
		expect(row.value).toBe(value.replace("\n\noutro", "\n|  |  |\n\noutro"));
		expect(edit(row, "deleteRow").value).toBe(value);
		const col = edit(cell, "columnAfter");
		expect(col.value).toContain("| a\\|b | point |  |");
		expect(edit(col, "deleteColumn").value).toBe(value);
		const outside = { value, start: 0, end: 0 };
		expect(edit(outside, "deleteColumn")).toBe(outside);
	});
	test("converts selected lines into tasks or an ordered list", () => {
		const s = { value: "alpha\nbeta", start: 0, end: 10 };
		expect(edit(s, "taskList").value).toBe("- [ ] alpha\n- [ ] beta");
		expect(edit(s, "orderedList").value).toBe("1. alpha\n2. beta");
	});
	test("tables and fences share block spacing and retain their cursor positions", () => {
		const block = { value: "A\ncode\nB", start: 2, end: 6 };
		const code = edit(block, "codeBlock");
		expect(code.value).toBe("A\n\n```\ncode\n```\n\nB");
		expect(code.value.slice(code.start, code.end)).toBe("code");
		const table = edit({ value: "A\n\nB", start: 2, end: 2 }, "table");
		expect(table.value).toBe("A\n\n|  |  |\n| --- | --- |\n|  |  |\n\nB");
		expect(table.start).toBe(5);
		for (const inside of [code, table]) {
			expect(edit(inside, "insertAlert", "tip")).toBe(inside);
		}
	});
});

test("source tools retain old GFM content when editing a link, strikethrough or ragged table", () => {
	const value = "See [rules](https://old.example) and ~late~.";
	const at = (text: string) => ({
		value,
		start: value.indexOf(text),
		end: value.indexOf(text) + text.length,
	});
	expect(edit(at("rules"), "link", "https://new.example").value).toBe(
		"See [rules](<https://new.example>) and ~late~.",
	);
	expect(edit(at("at"), "strike").value).toBe(
		"See [rules](https://old.example) and late.",
	);
	const table = "| A | B |\n|---|---|\n| 1 | 2 | extra |";
	expect(
		edit(
			{ value: table, start: table.indexOf("1"), end: table.indexOf("1") },
			"rowAfter",
		).value,
	).toContain("| 1 | 2 | extra |");
	const oldList = "1. alpha\n2. beta";
	expect(
		edit({ value: oldList, start: 0, end: oldList.length }, "bulletList").value,
	).toBe("- alpha\n- beta");
});
