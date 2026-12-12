import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/lib/locale";
import type { EditorControls } from "./commands";
import { formatSource, parseSource, type SourceSelection, sourceContext } from "./source";

function boundHistory(past: SourceSelection[]) {
  let units = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    units += past[i].value.length;
    if (units > 2_000_000 || past.length - i > 100) {
      past.splice(0, i + 1);
      return;
    }
  }
}

export function SourceEditor({
  value,
  onChange,
  onControls,
}: {
  value: string;
  onChange(value: string): void;
  onControls(controls: EditorControls | null): void;
}) {
  const { t } = useLocale();
  const input = useRef<HTMLTextAreaElement>(null);
  const history = useRef<{ past: SourceSelection[]; future: SourceSelection[] }>({
    past: [],
    future: [],
  });
  const [range, setRange] = useState({ start: 0, end: 0 });
  const pending = useRef<SourceSelection | null>(null);
  // Textarea offsets count LF as one character, including for a stored CRLF document.
  const normalized = useMemo(() => value.replace(/\r\n?/g, "\n"), [value]);
  const deferred = useDeferredValue(normalized);
  const tree = useMemo(() => parseSource(deferred), [deferred]);
  const current = useMemo(() => ({ value: normalized, ...range }), [normalized, range]);

  function selection() {
    const el = input.current;
    return el ? { start: el.selectionStart, end: el.selectionEnd } : range;
  }

  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    if (pending.current) {
      const { start, end } = pending.current;
      el.focus({ preventScroll: true });
      el.setSelectionRange(start, end);
      pending.current = null;
    }
    const state = history.current;
    const context = sourceContext(tree, current);
    const disabled = context.disabled;
    if (!state.past.length) disabled.add("undo");
    if (!state.future.length) disabled.add("redo");
    const controls: EditorControls = {
      read: () => value,
      active: new Set(context.active.keys()),
      disabled,
      run(command, argument) {
        if (disabled.has(command)) return;
        const previous = { value, start: el.selectionStart, end: el.selectionEnd };
        let next: SourceSelection | undefined;
        if (command === "undo") {
          next = state.past.pop();
          state.future.push(previous);
        } else if (command === "redo") {
          next = state.future.pop();
          state.past.push(previous);
        } else {
          const source = { ...previous, value: el.value };
          next = formatSource(
            source,
            sourceContext(source.value === deferred ? tree : parseSource(source.value), source),
            command,
            argument,
          );
          if (next.value === source.value) return;
          state.past.push(previous);
          state.future = [];
        }
        boundHistory(state.past);
        if (next) {
          pending.current = next;
          setRange({ start: next.start, end: next.end });
          onChange(next.value);
        }
      },
    };
    onControls(controls);
    const shortcut = (e: KeyboardEvent) => {
      if (e.isComposing || !(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z" || key === "y") {
        e.preventDefault();
        controls.run(key === "y" || e.shiftKey ? "redo" : "undo");
      }
    };
    el.addEventListener("keydown", shortcut);
    return () => el.removeEventListener("keydown", shortcut);
  }, [current, deferred, tree, value, onControls, onChange]);

  useLayoutEffect(() => () => onControls(null), [onControls]);

  return (
    <Textarea
      id="competition-notes"
      aria-label={t("markdown.notes")}
      ref={input}
      value={value}
      className="h-full min-h-0 flex-1 field-sizing-fixed overflow-auto overscroll-contain rounded-none border-0 font-mono focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      onSelect={() => {
        const next = selection();
        setRange((last) => (last.start === next.start && last.end === next.end ? last : next));
      }}
      onChange={(e) => {
        const state = history.current;
        state.past.push({ value, ...range });
        boundHistory(state.past);
        state.future = [];
        setRange(selection());
        onChange(e.currentTarget.value);
      }}
    />
  );
}
