import type { Root, RootContent } from "mdast";
import type { Plugin } from "unified";

export const alertTypes = ["note", "tip", "important", "warning", "caution"] as const;
export type AlertType = (typeof alertTypes)[number];

// Check the original first line so escaped brackets and character references
// stay ordinary quotes even after Markdown decoding.
export function alertMarker(block: RootContent, source: string) {
  if (block.type !== "blockquote" || !block.position) return;
  const first = block.children[0];
  if (first?.type !== "paragraph" && first?.type !== "heading") return;
  const text = first.children[0];
  if (text?.type !== "text") return;
  const { start, end } = block.position;
  const marker = /^>[ \t]*\[!([a-z]+)\][ \t]*(?:[\r\n]|$)/i.exec(
    source.slice(start.offset, end.offset),
  );
  const name = marker?.[1].toLowerCase();
  const type = alertTypes.find((kind) => kind === name);
  if (type) return { type, first, text };
}

export function markAlerts(tree: Root, source: string) {
  for (const block of tree.children) {
    if (block.type !== "blockquote") continue;
    const marker = alertMarker(block, source);
    if (!marker) continue;
    const { type, first, text } = marker;
    text.value = text.value.slice(type.length + 3).replace(/^(?:\r\n?|\n)/, "");
    if (!text.value) {
      first.children.shift();
      if (first.children[0]?.type === "break") first.children.shift();
    }
    if (!first.children.length) {
      block.children.shift();
      // Markdown parses an immediately following --- as a setext underline
      // for the marker. Once the marker is gone the rule belongs to the body.
      if (first.type === "heading") {
        const underline = source
          .slice(text.position?.end.offset, first.position?.end.offset)
          .match(/[-=]+/)?.[0];
        if (underline)
          block.children.unshift(
            underline.startsWith("---")
              ? { type: "thematicBreak" }
              : { type: "paragraph", children: [{ type: "text", value: underline }] },
          );
      }
    }
    block.data = { ...block.data, hName: "aside", hProperties: { "data-alert": type } };
  }
}

export const remarkAlerts: Plugin<[], Root> = () => (tree, file) => {
  markAlerts(tree, String(file.value));
};
