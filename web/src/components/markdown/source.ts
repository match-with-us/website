import type { Nodes, Root, Table } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { alertSource, type Command, tableEdits } from "./commands";

const parser = unified().use(remarkParse).use(remarkGfm);
export const parseSource = (value: string) => parser.parse(value);

export interface SourceSelection {
  value: string;
  start: number;
  end: number;
}

function replace(
  s: SourceSelection,
  from: number,
  to: number,
  text: string,
  start: number,
  end = start,
): SourceSelection {
  return {
    value: s.value.slice(0, from) + text + s.value.slice(to),
    start: from + start,
    end: from + end,
  };
}

const marks = { bold: "**", italic: "*", strike: "~~", inlineCode: "`" } as const;
const types = {
  strong: "bold",
  emphasis: "italic",
  delete: "strike",
  inlineCode: "inlineCode",
  heading: "heading",
  blockquote: "blockquote",
  code: "codeBlock",
} as const;

function sourceRange(first?: Nodes, last = first) {
  const from = first?.position?.start.offset;
  const to = last?.position?.end.offset;
  if (from !== undefined && to !== undefined) return { from, to };
}

function selectedNodes(tree: Nodes, start: number, end: number): Nodes[] {
  const range = sourceRange(tree);
  if (!range || start < range.from || end > range.to) return [];
  if (!("children" in tree)) return [tree];
  return [tree, ...tree.children.flatMap((child) => selectedNodes(child, start, end))];
}

export function sourceContext(tree: Root, s: SourceSelection) {
  const nodes = selectedNodes(tree, s.start, s.end);
  const active = new Map<Command, Nodes>();
  for (const node of nodes) {
    if (Object.hasOwn(types, node.type) && (node.type !== "heading" || node.depth === 2))
      active.set(types[node.type as keyof typeof types], node);
    if (node.type === "link" || node.type === "linkReference") active.set("link", node);
    if (node.type === "list") active.set(node.ordered ? "orderedList" : "bulletList", node);
    if (node.type === "listItem" && typeof node.checked === "boolean") {
      active.delete("bulletList");
      active.set("taskList", node);
    }
  }
  const table = nodes.find((node): node is Table => node.type === "table");
  const row = table?.children.findIndex((node) => nodes.includes(node)) ?? -1;
  const column = table?.children[row]?.children.findIndex((node) => nodes.includes(node)) ?? -1;
  const disabled = new Set<Command>();
  if (table || active.has("codeBlock")) disabled.add("insertAlert");
  if (!table || row < 0 || column < 0) {
    for (const command of tableEdits) disabled.add(command);
  } else {
    disabled.add("table");
    if (row === 0 || table.children.length <= 2) disabled.add("deleteRow");
    const width = table.children[0].children.length;
    if (column >= width) disabled.add("columnAfter");
    if (width <= 1 || column >= width) disabled.add("deleteColumn");
  }
  return { active, disabled, table, row, column };
}

function delimit(s: SourceSelection, command: keyof typeof marks, active?: Nodes) {
  const selected = s.value.slice(s.start, s.end);
  if (active) {
    const range = sourceRange(active);
    if (!range) return s;
    const { from, to } = range;
    const markerLength =
      command === "inlineCode"
        ? (s.value.slice(from).match(/^`+/)?.[0].length ?? marks.inlineCode.length)
        : command === "strike" && !s.value.startsWith("~~", from)
          ? 1
          : marks[command].length;
    const content =
      active.type === "inlineCode"
        ? active.value
        : s.value.slice(from + markerLength, to - markerLength);
    const pos = (i: number) => Math.min(content.length, Math.max(0, i - from - markerLength));
    return replace(s, from, to, content, pos(s.start), pos(s.end));
  }
  if (command !== "inlineCode" && selected.length > 0) {
    const content = selected.trim();
    if (!content) return s;
    const start = s.start + selected.indexOf(content);
    const marker = marks[command];
    return replace(
      s,
      start,
      start + content.length,
      marker + content + marker,
      marker.length,
      marker.length + content.length,
    );
  }
  let marker: string = marks[command];
  if (command === "inlineCode") {
    const ticks = selected.match(/`+/g) ?? [];
    marker = "`".repeat(1 + Math.max(0, ...ticks.map((run) => run.length)));
  }
  const pad =
    command === "inlineCode" && (/^`|`$/.test(selected) || /^ .* $/.test(selected)) ? " " : "";
  const opening = marker + pad;
  return replace(
    s,
    s.start,
    s.end,
    opening + selected + pad + marker,
    opening.length,
    opening.length + selected.length,
  );
}

const prefixes = {
  heading: { pattern: /^##(?:\s+|$)/, prefix: "## " },
  blockquote: { pattern: /^> ?/, prefix: "> " },
  bulletList: { pattern: /^[-*+] +(?!\[[ xX]\])/, prefix: "- " },
  orderedList: { pattern: /^\d+[.)]\s+/, prefix: "1. " },
  taskList: { pattern: /^[-*+] \[[ xX]\]\s*/, prefix: "- [ ] " },
} as const;

function selectedLines(s: SourceSelection) {
  const from = s.start ? s.value.lastIndexOf("\n", s.start - 1) + 1 : 0;
  // A selection ending at column zero excludes the following line.
  const lineEnd = s.value.indexOf("\n", Math.max(s.start, s.end - 1));
  const to = lineEnd < 0 ? s.value.length : lineEnd;
  return { from, to };
}

function prefixLines(s: SourceSelection, command: keyof typeof prefixes) {
  const { from, to } = selectedLines(s);
  const lines = s.value.slice(from, to).split("\n");
  const { pattern, prefix } = prefixes[command];
  const split = lines.map((line) => {
    const indent = line.match(/^[ \t]*/)?.[0] ?? "";
    return { indent, content: line.slice(indent.length) };
  });
  const remove = split.every(({ content }) => pattern.test(content));
  const text = split
    .map(({ indent, content }, i) => {
      if (remove) return indent + content.replace(pattern, "");
      if (command === "heading") content = content.replace(/^#{1,6}\s+/, "");
      if (command.endsWith("List"))
        content = content.replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "");
      return indent + (command === "orderedList" ? `${i + 1}. ` : prefix) + content;
    })
    .join("\n");
  return replace(s, from, to, text, s.start === s.end ? text.length : 0, text.length);
}

// Add only the line breaks missing between a standalone block and its neighbors.
function insertBlock(s: SourceSelection, block: string, cursor = block.length, length = 0) {
  const { value, start, end } = s;
  function gap(edge?: string, next?: string) {
    if (!edge || (edge === "\n" && next === "\n")) return "";
    return edge === "\n" ? "\n" : "\n\n";
  }
  const before = gap(value[start - 1], value[start - 2]);
  const after = gap(value[end], value[end + 1]);
  const offset = before.length + cursor;
  return replace(s, start, end, before + block + after, offset, offset + length);
}

function changeTable(s: SourceSelection, command: Command, table: Table, row: number, col: number) {
  const range = sourceRange(table);
  if (!range) return s;
  const { from, to } = range;
  const align = table.align?.slice() ?? Array(table.children[0].children.length).fill(null);
  const rows = table.children.map(({ children }) => {
    // GFM permits a source row to contain more cells than its rendered header.
    const values = children.map((cell) => {
      const content = sourceRange(cell.children[0], cell.children.at(-1));
      return content ? s.value.slice(content.from, content.to) : "";
    });
    while (values.length < align.length) values.push("");
    return values;
  });
  if (command === "rowAfter")
    rows.splice(
      row + 1,
      0,
      align.map(() => ""),
    );
  if (command === "deleteRow") rows.splice(row, 1);
  if (command === "columnAfter" || command === "deleteColumn") {
    const adding = command === "columnAfter";
    if (adding) align.splice(col + 1, 0, null);
    else align.splice(col, 1);
    for (const cells of rows) {
      if (adding) cells.splice(col + 1, 0, "");
      else cells.splice(col, 1);
    }
  }
  const alignment = align.map(
    (a) =>
      ({ left: ":---", right: "---:", center: ":---:" })[a as "left" | "right" | "center"] ?? "---",
  );
  const lines = [rows[0], alignment, ...rows.slice(1)].map((cells) => `| ${cells.join(" | ")} |`);
  // Reuse the delimiter line's structural indentation (e.g. a table in a quote).
  const indent =
    s.value
      .slice(from, to)
      .split("\n")[1]
      .match(/^[\s>]*/)?.[0] ?? "";
  const text = lines.join(`\n${indent}`);
  const nextRow = Math.min(rows.length - 1, row + Number(command === "rowAfter"));
  const nextCol = Math.min(align.length - 1, col + Number(command === "columnAfter"));
  const line = nextRow ? nextRow + 1 : 0;
  const offset =
    lines.slice(0, line).reduce((n, l) => n + l.length + 1 + indent.length, 2) +
    rows[nextRow].slice(0, nextCol).reduce((n, cell) => n + cell.length + 3, 0);
  return replace(s, from, to, text, offset);
}

export function formatSource(
  s: SourceSelection,
  ctx: ReturnType<typeof sourceContext>,
  command: Command,
  argument?: string,
): SourceSelection {
  if (ctx.disabled.has(command)) return s;
  if (Object.hasOwn(marks, command))
    return delimit(s, command as keyof typeof marks, ctx.active.get(command));
  if (Object.hasOwn(prefixes, command)) return prefixLines(s, command as keyof typeof prefixes);
  if (command === "insertAlert" && argument) {
    const { from, to } = selectedLines(s);
    const start = s.start === s.end ? to : from;
    return insertBlock(
      { value: s.value, start, end: to },
      alertSource(argument, s.value.slice(start, to)),
    );
  }
  const selected = s.value.slice(s.start, s.end);
  if (command === "link" && argument) {
    const link = ctx.active.get("link");
    let { start, end } = s;
    let label = selected || argument;
    let title = "";
    if (link?.type === "link" || link?.type === "linkReference") {
      const range = sourceRange(link);
      if (!range) return s;
      start = range.from;
      end = range.to;
      const content = sourceRange(link.children[0], link.children.at(-1));
      label = content ? s.value.slice(content.from, content.to) : argument;
      if (link.type === "link" && link.title) title = ` ${JSON.stringify(link.title)}`;
    }
    const url = argument.replace(/[\s<>\\]/g, encodeURIComponent);
    const text = `[${label}](<${url}>${title})`;
    return replace(s, start, end, text, 1, label.length + 1);
  }
  if (command === "table") return insertBlock(s, "|  |  |\n| --- | --- |\n|  |  |", 2);
  if (command === "codeBlock") {
    const active = ctx.active.get("codeBlock");
    if (active?.type === "code") {
      const range = sourceRange(active);
      if (!range) return s;
      return replace(s, range.from, range.to, active.value, 0, active.value.length);
    }
    const ticks = "`".repeat(
      Math.max(3, ...(selected.match(/`+/g) ?? []).map((run) => run.length + 1)),
    );
    return insertBlock(s, `${ticks}\n${selected}\n${ticks}`, ticks.length + 1, selected.length);
  }
  if (ctx.table && (tableEdits as readonly Command[]).includes(command))
    return changeTable(s, command, ctx.table, ctx.row, ctx.column);
  return s;
}
