import { redo, undo } from "@milkdown/kit/prose/history";
import { NodeSelection } from "@milkdown/kit/prose/state";
import { $node, $remark, $view } from "@milkdown/kit/utils";
import type { Literal, Nodes, Root } from "mdast";
import { defaultUrlTransform } from "react-markdown";
import { alertMarker } from "./alerts";

interface RawMarkdown extends Literal {
  type: "rawMarkdown";
}
declare module "mdast" {
  interface RootContentMap {
    rawMarkdown: RawMarkdown;
  }
}

const supported = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "list",
  "listItem",
  "text",
  "break",
  "strong",
  "emphasis",
  "delete",
  "inlineCode",
  "code",
  "link",
  "image",
  "thematicBreak",
  "table",
  "tableRow",
  "tableCell",
]);

function canEdit(node: Nodes): boolean {
  if (!supported.has(node.type) || (node.type === "code" && node.meta)) return false;
  if (node.type === "table") {
    // ProseMirror tables need a header and at least one rectangular body row.
    const columns = node.children[0]?.children.length;
    if (node.children.length < 2 || node.children.some((row) => row.children.length !== columns))
      return false;
  }
  if (
    (node.type === "image" || node.type === "link") &&
    typeof node.url === "string" &&
    node.url &&
    !defaultUrlTransform(node.url)
  )
    return false;
  return !("children" in node) || node.children.every(canEdit);
}

// Inspect the entire parsed file before the presets expand reference links or
// wrap HTML into paragraphs. Offsets and the VFile use the same UTF-16 units.
export function keepRawMarkdown(tree: Root, source: string) {
  tree.children = tree.children.map((block) => {
    const { start, end } = block.position ?? {};
    if (start?.offset == null || end?.offset == null) return block;
    // Milkdown's quote serializer escapes alert markers as ordinary text.
    if (!alertMarker(block, source) && canEdit(block)) return block;
    let from = start.offset;
    let to = end.offset;
    while (from > 0 && (source[from - 1] === " " || source[from - 1] === "\t")) from--;
    while (source[to] === " " || source[to] === "\t") to++;
    return {
      type: "rawMarkdown",
      value: source.slice(from, to),
      position: {
        start: { ...start, offset: from, column: start.column - (start.offset - from) },
        end: { ...end, offset: to, column: end.column + (to - end.offset) },
      },
    };
  });
}
export const protectSourceBlocks = $remark("protectSourceBlocks", () => () => (tree, file) => {
  keepRawMarkdown(tree, String(file.value));
});

// Textarea values normalize all line endings to LF. Keep the source on either
// side of an edit, and use its newline convention for newly inserted lines.
export function editedSource(source: string, value: string): string {
  if (!source.includes("\r")) return value;
  const before = source.replace(/\r\n?/g, "\n");
  let start = 0;
  while (start < before.length && start < value.length && before[start] === value[start]) start++;
  let end = before.length;
  let newEnd = value.length;
  while (end > start && newEnd > start && before[end - 1] === value[newEnd - 1]) {
    end--;
    newEnd--;
  }
  let from = 0;
  let to = 0;
  for (let i = 0; i < end; i++) {
    to += source.startsWith("\r\n", to) ? 2 : 1;
    if (i < start) from = to;
  }
  const newline = source.match(/\r\n|\n|\r/)?.[0] ?? "\n";
  return (
    source.slice(0, from) + value.slice(start, newEnd).replaceAll("\n", newline) + source.slice(to)
  );
}

export function rawMarkdownBlock(label: string) {
  const raw = $node("raw_markdown", () => ({
    group: "block",
    atom: true,
    isolating: true,
    attrs: { source: { default: "", validate: "string" } },
    parseDOM: [
      {
        tag: "pre[data-markdown-source]",
        getAttrs: (dom) => ({ source: dom.textContent ?? "" }),
      },
    ],
    toDOM: (node) => ["pre", { "data-markdown-source": "" }, node.attrs.source],
    parseMarkdown: {
      match: (node) => node.type === "rawMarkdown",
      runner: (state, node, type) => {
        state.addNode(type, { source: node.value });
      },
    },
    toMarkdown: {
      match: (node) => node.type.name === "raw_markdown",
      // The mdast HTML writer is a literal writer, including for arbitrary
      // Markdown. This output is submitted as text, never inserted as DOM.
      runner: (state, node) => {
        state.addNode("html", undefined, node.attrs.source);
      },
    },
  }));
  const editable = $view(raw, () => (node, view, getPos) => {
    const dom = document.createElement("label");
    dom.setAttribute("data-markdown-source", "");
    dom.contentEditable = "false";
    dom.className = "my-3 block min-w-0 space-y-1 border p-3";
    const caption = document.createElement("span");
    caption.className = "text-xs font-medium text-muted-foreground";
    caption.textContent = label;
    const field = document.createElement("textarea");
    field.setAttribute("aria-label", label);
    field.className =
      "block min-h-12 w-full resize-y field-sizing-content bg-transparent font-mono text-sm focus-visible:outline-ring";
    field.rows = 2;
    field.value = node.attrs.source;
    dom.append(caption, field);
    field.onfocus = () => {
      const pos = getPos();
      if (pos !== undefined)
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
    };
    field.oninput = () => {
      const pos = getPos();
      if (pos === undefined) return;
      const source = editedSource(node.attrs.source, field.value);
      if (node.attrs.source !== source)
        view.dispatch(view.state.tr.setNodeAttribute(pos, "source", source));
    };
    field.onkeydown = (event) => {
      if (event.isComposing || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      (key === "y" || event.shiftKey ? redo : undo)(view.state, view.dispatch);
    };
    return {
      dom,
      stopEvent: () => true,
      ignoreMutation: () => true,
      update(next) {
        if (next.type !== node.type) return false;
        node = next;
        const value = String(node.attrs.source).replace(/\r\n?/g, "\n");
        if (field.value !== value) field.value = value;
        return true;
      },
    };
  });
  return [raw, editable];
}
