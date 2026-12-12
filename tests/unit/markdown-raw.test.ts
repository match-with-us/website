import { expect, test } from "bun:test";
import { markAlerts } from "../../web/src/components/markdown/alerts";
import {
	editedSource,
	keepRawMarkdown,
} from "../../web/src/components/markdown/rawMarkdown";
import { parseSource } from "../../web/src/components/markdown/source";

test("alert headings leave Markdown children intact and stay editable as exact source on mobile", () => {
	const blocks = [
		"> [!NOTE]\r\n> **Deadline**",
		"  > [!tip]  \r\n  > Read [the rules](https://example.test).",
		"> [!IMPORTANT]\r\n>\r\n> - [x] Register",
		"> [!WARNING]\r\n> First\r\n>\r\n> Second",
		"> [!CAUTION]\r\n> `rm`",
	];
	const source = blocks.join("\r\n\r\n");
	const article = parseSource(source);
	markAlerts(article, source);
	expect(
		article.children.map((node) => node.data?.hProperties?.["data-alert"]),
	).toEqual(["note", "tip", "important", "warning", "caution"]);
	expect(article.children).toMatchObject([
		{ children: [{ children: [{ type: "strong" }] }] },
		{
			children: [
				{ children: [{ value: "Read " }, { type: "link" }, { value: "." }] },
			],
		},
		{ children: [{ type: "list", children: [{ checked: true }] }] },
		{
			children: [
				{ children: [{ value: "First" }] },
				{ children: [{ value: "Second" }] },
			],
		},
		{ children: [{ type: "paragraph", children: [{ type: "inlineCode" }] }] },
	]);
	const mobile = parseSource(source);
	keepRawMarkdown(mobile, source);
	expect(mobile.children).toMatchObject(
		blocks.map((value) => ({ type: "rawMarkdown", value })),
	);
});

test("only a literal marker on its own line opens a top-level alert", () => {
	const source = [
		"> \\[!TIP]\n> Keep the brackets",
		"> [!NOTE] and more text",
		"> [!UNKNOWN]\n> Other",
		"> An ordinary quote\n> [!CAUTION]",
		"- > [!WARNING]\n  > Nested",
		"```md\n> [!IMPORTANT]\n> Example\n```",
	].join("\n\n");
	const tree = parseSource(source);
	markAlerts(tree, source);
	expect(tree).toEqual(parseSource(source));
});

test("unsupported Markdown keeps its independent source blocks, indentation and UTF-16 offsets", () => {
	const blocks = [
		"# 正文 😀",
		"  中文 <em>行</em>  ",
		"List\r\nwith [a reference][ref].",
		"  [ref]: https://example.test",
		"[^1]: note",
		"| Name | Points |\r\n| --- | --- |\r\n| A | 2 |",
		"| Header only |\r\n| --- |",
		"- [x] Completed",
		"[unsupported](file:///example.txt)",
	];
	const source = blocks.join("\r\n\r\n");
	const tree = parseSource(source);
	keepRawMarkdown(tree, source);
	expect(tree.children.map((node) => node.type)).toEqual([
		"heading",
		"rawMarkdown",
		"rawMarkdown",
		"rawMarkdown",
		"rawMarkdown",
		"table",
		"rawMarkdown",
		"list",
		"rawMarkdown",
	]);
	for (const [i, node] of tree.children.entries()) {
		if (node.type !== "rawMarkdown") continue;
		expect(node.value).toBe(blocks[i]);
		expect(
			source.slice(node.position?.start.offset, node.position?.end.offset),
		).toBe(node.value);
	}
});

test("editing an original Markdown block preserves line endings around the change", () => {
	const source = "一\r\n二\n三\r四😀";
	expect(editedSource(source, "一\n二+\n三\n四😀")).toBe("一\r\n二+\n三\r四😀");
	expect(editedSource(source, "一\n插入\n二\n三\n四😀")).toBe(
		"一\r\n插入\r\n二\n三\r四😀",
	);
	expect(editedSource(source, "一\n三\n四😀")).toBe("一\r\n三\r四😀");
	expect(editedSource(source, "")).toBe("");
	expect(editedSource(source, source.replace(/\r\n?/g, "\n"))).toBe(source);
});
