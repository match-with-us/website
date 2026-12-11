import { commandsCtx, documentSerializerCtx, markdownSourceKey } from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import {
  createCodeBlockCommand,
  linkSchema,
  toggleBlockquoteCommand,
  toggleBulletListCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleOrderedListCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInHeadingCommand,
} from "@milkdown/kit/preset/commonmark";
import {
  addColAfterCommand,
  addRowAfterCommand,
  getGfmFormat,
  insertTableCommand,
  toggleStrikethroughCommand,
  toggleTaskListCommand,
} from "@milkdown/kit/preset/gfm";
import { redo, redoDepth, undo, undoDepth } from "@milkdown/kit/prose/history";
import { NodeSelection } from "@milkdown/kit/prose/state";
import { deleteColumn, deleteRow, isInTable, selectedRect } from "@milkdown/kit/prose/tables";
import type { EditorView } from "@milkdown/kit/prose/view";
import { defaultUrlTransform } from "react-markdown";
import { type Command, type EditorControls, formats, tableEdits } from "./commands";

export function richControls(ctx: Ctx, view: EditorView): EditorControls {
  const { state } = view;
  const format = getGfmFormat(ctx, state);
  const active = new Set<Command>();
  if (format.strong) active.add("bold");
  if (format.emphasis) active.add("italic");
  if (format.strikethrough) active.add("strike");
  if (format.inlineCode) active.add("inlineCode");
  if (format.blockquote) active.add("blockquote");
  if (format.headingLevel === 2) active.add("heading");
  if (format.block === "code_block") active.add("codeBlock");
  if (format.link) active.add("link");
  if (format.list)
    active.add(
      ({ bullet: "bulletList", ordered: "orderedList", task: "taskList" } as const)[format.list],
    );

  const disabled = new Set<Command>();
  if (!undoDepth(state)) disabled.add("undo");
  if (!redoDepth(state)) disabled.add("redo");
  const raw = format.block === "raw_markdown";
  if (raw) {
    for (const command of formats) disabled.add(command);
    disabled.add("link");
    disabled.add("table");
  }
  if (isInTable(state)) {
    const rect = selectedRect(state);
    disabled.add("table");
    if (rect.top === 0 || rect.map.height - (rect.bottom - rect.top) < 2) disabled.add("deleteRow");
    if (rect.map.width === rect.right - rect.left) disabled.add("deleteColumn");
  } else {
    for (const command of tableEdits) disabled.add(command);
  }

  const manager = ctx.get(commandsCtx);
  const actions: Record<Command, (argument?: string) => void> = {
    bold: () => manager.call(toggleStrongCommand.key),
    italic: () => manager.call(toggleEmphasisCommand.key),
    strike: () => manager.call(toggleStrikethroughCommand.key),
    inlineCode: () => manager.call(toggleInlineCodeCommand.key),
    codeBlock: () =>
      format.block === "code_block"
        ? manager.call(turnIntoTextCommand.key)
        : manager.call(createCodeBlockCommand.key),
    heading: () => manager.call(wrapInHeadingCommand.key, format.headingLevel === 2 ? 0 : 2),
    blockquote: () => manager.call(toggleBlockquoteCommand.key),
    bulletList: () => manager.call(toggleBulletListCommand.key),
    orderedList: () => manager.call(toggleOrderedListCommand.key),
    taskList: () => manager.call(toggleTaskListCommand.key),
    link: (href) => {
      if (!href || !defaultUrlTransform(href)) return;
      const { selection, tr } = state;
      const type = linkSchema.type(ctx);
      const mark = type.create({ href, title: format.link?.title ?? null });
      if (!selection.empty) {
        for (const { $from, $to } of selection.ranges) tr.addMark($from.pos, $to.pos, mark);
      } else if (format.link) {
        tr.addMark(format.link.from, format.link.to, mark);
      } else if (selection.$from.parent.type.allowsMarkType(type)) {
        tr.insertText(href, selection.from).addMark(
          selection.from,
          selection.from + href.length,
          mark,
        );
      }
      if (tr.docChanged) view.dispatch(tr.scrollIntoView());
    },
    table: () => manager.call(insertTableCommand.key, { row: 2, col: 2 }),
    rowAfter: () => manager.call(addRowAfterCommand.key),
    columnAfter: () => manager.call(addColAfterCommand.key),
    deleteColumn: () => deleteColumn(view.state, view.dispatch),
    deleteRow: () => deleteRow(view.state, view.dispatch),
    undo: () => undo(view.state, view.dispatch),
    redo: () => redo(view.state, view.dispatch),
  };

  return {
    active,
    disabled,
    run(command, argument) {
      if (disabled.has(command)) return;
      actions[command](argument);
      if (raw && view.state.selection instanceof NodeSelection) {
        const element = view.nodeDOM(view.state.selection.from);
        if (element instanceof HTMLElement) element.querySelector("textarea")?.focus();
      } else view.focus();
    },
    read: () =>
      ctx.get(documentSerializerCtx)(view.state.doc, markdownSourceKey.getState(view.state)),
  };
}
