export const formats = [
  "heading",
  "bold",
  "italic",
  "strike",
  "inlineCode",
  "codeBlock",
  "blockquote",
  "bulletList",
  "orderedList",
  "taskList",
] as const;
export const tableEdits = ["rowAfter", "deleteRow", "columnAfter", "deleteColumn"] as const;
export type Command =
  | (typeof formats)[number]
  | (typeof tableEdits)[number]
  | "link"
  | "table"
  | "undo"
  | "redo";

export interface EditorControls {
  active: ReadonlySet<Command>;
  disabled: ReadonlySet<Command>;
  run(command: Command, argument?: string): void;
  read(): string;
}
