import { describe, expect, test } from "bun:test";
import type { Command } from "../../web/src/components/markdown/commands";
import {
  parseSource,
  formatSource,
  sourceContext,
  type SourceSelection,
} from "../../web/src/components/markdown/source";

function edit(s: SourceSelection, command: Command, argument?: string) {
  return formatSource(s, sourceContext(parseSource(s.value), s), command, argument);
}

describe("Markdown source toolbar", () => {
  test("toggles the selected formatting and keeps the selection", () => {
    const s = { value: "中文 draft", start: 3, end: 8 };
    const bold = edit(s, "bold");
    expect(bold.value).toBe("中文 **draft**");
    expect(edit(bold, "bold")).toEqual(s);
    expect(edit({ value: "a`b", start: 0, end: 3 }, "inlineCode").value).toBe("``a`b``");
  });
  test("table edits preserve surrounding text, alignment and escaped pipes", () => {
    const value = "intro\n\n| Name | X |\n| :--- | ---: |\n| a\\|b | point |\n\noutro";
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
  expect(edit(at("at"), "strike").value).toBe("See [rules](https://old.example) and late.");
  const table = "| A | B |\n|---|---|\n| 1 | 2 | extra |";
  expect(
    edit({ value: table, start: table.indexOf("1"), end: table.indexOf("1") }, "rowAfter").value,
  ).toContain("| 1 | 2 | extra |");
  const oldList = "1. alpha\n2. beta";
  expect(edit({ value: oldList, start: 0, end: oldList.length }, "bulletList").value).toBe(
    "- alpha\n- beta",
  );
});
