import { expect, test } from "bun:test";
import {
	editedSource,
	keepRawMarkdown,
} from "../../web/src/components/markdown/rawMarkdown";
import { parseSource } from "../../web/src/components/markdown/source";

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
