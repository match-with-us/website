import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  preserveSourceCtx,
  rootCtx,
} from "@milkdown/kit/core";
import { history } from "@milkdown/kit/plugin/history";
import { commonmark, imageSchema, linkSchema } from "@milkdown/kit/preset/commonmark";
import { gfm, taskCheckboxPlugin } from "@milkdown/kit/preset/gfm";
import { Plugin } from "@milkdown/kit/prose/state";
import "@milkdown/kit/prose/view/style/prosemirror.css";
import { $prose } from "@milkdown/kit/utils";
import { useEffect, useRef, useState } from "react";
import { defaultUrlTransform } from "react-markdown";
import { Markdown } from "@/components/Article";
import { useLocale } from "@/lib/locale";
import type { EditorControls } from "./commands";
import { protectSourceBlocks, rawMarkdownBlock } from "./rawMarkdown";
import { richControls } from "./richControls";

interface Props {
  initialValue: string;
  onChange: (value: string) => void;
  onControls: (controls: EditorControls | null) => void;
}

export default function RichEditor({ initialValue, onChange, onControls }: Props) {
  const { t } = useLocale();
  const label = t("markdown.notes");
  const rawLabel = t("markdown.rawBlock");
  const original = useRef(initialValue);
  const callbacks = useRef({ onChange, onControls });
  callbacks.current = { onChange, onControls };
  const mount = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [editable, setEditable] = useState(false);

  useEffect(() => {
    if (!mount.current) return;
    let active = true;
    setEditable(false);
    setFailed(false);
    // Each asynchronous mount owns its DOM, including during StrictMode replay.
    const host = document.createElement("div");
    mount.current.append(host);
    const changes = $prose(
      (ctx) =>
        new Plugin({
          view: () => ({
            update(view, previous) {
              if (!active) return;
              const controls = richControls(ctx, view);
              if (view.state.doc !== previous.doc) {
                original.current = controls.read();
                callbacks.current.onChange(original.current);
              }
              callbacks.current.onControls(controls);
            },
          }),
        }),
    );
    const editor = Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, host);
        ctx.set(defaultValueCtx, original.current);
        ctx.set(preserveSourceCtx, true);
        // Both parsed Markdown and pasted rich text pass through these DOM sinks.
        ctx.update(linkSchema.key, (schema) => (ctx) => ({
          ...schema(ctx),
          toDOM: ({ attrs }) => [
            "a",
            { title: attrs.title, href: defaultUrlTransform(attrs.href) || null },
          ],
        }));
        ctx.update(imageSchema.key, (schema) => (ctx) => ({
          ...schema(ctx),
          toDOM: ({ attrs }) => ["span", { title: attrs.title }, attrs.alt || attrs.src],
        }));
        ctx.update(editorViewOptionsCtx, (options) => ({
          ...options,
          attributes: {
            role: "textbox",
            "aria-label": label,
            "aria-multiline": "true",
            class:
              "typeset min-h-full min-w-0 p-4 outline-none focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-ring [&_td]:min-w-10 [&_th]:min-w-10 [&_li[data-item-type=task]]:list-none [&_li[data-item-type=task]>p]:inline",
          },
        }));
      })
      .use(protectSourceBlocks)
      .use(commonmark)
      .use(gfm)
      .use(taskCheckboxPlugin)
      .use(rawMarkdownBlock(rawLabel))
      .use(history)
      .use(changes);

    const ready = editor
      .create()
      .then(() => {
        if (active) {
          editor.action((ctx) =>
            callbacks.current.onControls(richControls(ctx, ctx.get(editorViewCtx))),
          );
          setEditable(true);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Cannot initialize Markdown editor", error);
          setFailed(true);
        }
      });

    return () => {
      active = false;
      callbacks.current.onControls(null);
      host.remove();
      void ready.then(() => editor.destroy());
    };
  }, [label, rawLabel]);

  if (failed) {
    return (
      <div className="flex h-full flex-col gap-2 p-4">
        <p role="alert">{t("common.retry")}</p>
        <textarea
          aria-label={rawLabel}
          className="min-h-0 w-full flex-1 resize-none border p-3 font-mono"
          defaultValue={original.current}
          onChange={(event) => {
            original.current = event.target.value;
            onChange(original.current);
          }}
        />
      </div>
    );
  }
  return (
    <>
      {!editable && (
        <div className="h-full overflow-auto p-4">
          <Markdown text={original.current} />
        </div>
      )}
      <div
        ref={mount}
        hidden={!editable}
        className="h-full min-w-0 overflow-auto overscroll-contain [&_.milkdown]:h-full [&>div]:h-full"
      />
    </>
  );
}
