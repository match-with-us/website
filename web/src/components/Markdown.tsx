import {
  Component,
  lazy,
  type ReactNode,
  type Ref,
  Suspense,
  useCallback,
  useDeferredValue,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale } from "@/lib/locale";
import { Markdown } from "./Article";
import type { EditorControls } from "./markdown/commands";
import { SourceEditor } from "./markdown/SourceEditor";
import { Toolbar } from "./markdown/Toolbar";
import { Card } from "./ui/card";

const RichEditor = lazy(() => import("./markdown/RichEditor"));

class EditorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Preview({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  return (
    <section aria-label={t("markdown.preview")} className="min-h-48 min-w-0 overflow-auto p-3">
      <p className="mb-2 hidden text-xs font-semibold text-muted-foreground @2xl/markdown:block">
        {t("markdown.preview")}
      </p>
      {children || <p className="text-muted-foreground">{t("markdown.placeholder")}</p>}
    </section>
  );
}

function EditorCard({
  controls,
  children,
}: {
  controls?: EditorControls | null;
  children: ReactNode;
}) {
  const { t } = useLocale();
  return (
    <Card
      data-slot="markdown-editor"
      className="@container/markdown min-w-0 gap-0 border py-0 shadow-none"
    >
      <h3 className="px-3 pt-3 text-sm font-semibold">{t("markdown.notes")}</h3>
      <Toolbar controls={controls} />
      {children}
    </Card>
  );
}

function SourcePane({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  return (
    <div className="hidden min-w-0 border-e @2xl/markdown:block">
      <p className="px-3 pt-3 text-xs font-semibold text-muted-foreground">
        {t("markdown.source")}
      </p>
      {children}
    </div>
  );
}

function StaticBody({ value, preview }: { value: string; preview: ReactNode }) {
  const { t } = useLocale();
  return (
    <div className="grid @2xl/markdown:grid-cols-2">
      <SourcePane>
        <textarea
          readOnly
          aria-label={t("markdown.notes")}
          value={value}
          rows={8}
          className="w-full resize-none p-3 font-mono"
        />
      </SourcePane>
      <Preview>{preview}</Preview>
    </div>
  );
}

export interface NotesHandle {
  read(): string;
}

export function MarkdownEditor({
  initialValue,
  ref,
}: {
  initialValue: string;
  ref: Ref<NotesHandle>;
}) {
  const [draft, setDraft] = useState(initialValue);
  const latest = useRef(initialValue);
  const [wide, setWide] = useState<boolean | null>(null);
  const [controls, setControls] = useState<EditorControls | null>(null);
  const active = useRef<EditorControls | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const onChange = useCallback((text: string) => {
    latest.current = text;
    setDraft(text);
  }, []);
  const onControls = useCallback((next: EditorControls | null) => {
    active.current = next;
    setControls(next);
  }, []);
  useImperativeHandle(ref, () => ({ read: () => active.current?.read() ?? latest.current }), []);

  useLayoutEffect(() => {
    const node = body.current;
    if (!node) return;
    let last: boolean | null = null;
    const measure = () => {
      const next = getComputedStyle(node).getPropertyValue("--split").trim() === "1";
      if (last === next) return;
      last = next;
      if (active.current) onChange(active.current.read());
      setWide(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [onChange]);

  const deferred = useDeferredValue(draft);
  const preview = useMemo(() => (deferred ? <Markdown text={deferred} /> : null), [deferred]);
  return (
    <EditorCard controls={controls}>
      <div ref={body} className="[--split:0] @2xl/markdown:[--split:1]">
        {wide === null ? (
          <StaticBody value={draft} preview={preview} />
        ) : wide ? (
          <div className="grid grid-cols-2">
            <SourcePane>
              <SourceEditor value={draft} onChange={onChange} onControls={onControls} />
            </SourcePane>
            <Preview>{preview}</Preview>
          </div>
        ) : (
          <EditorBoundary
            fallback={<SourceEditor value={draft} onChange={onChange} onControls={onControls} />}
          >
            <Suspense fallback={<Preview>{preview}</Preview>}>
              <RichEditor initialValue={draft} onChange={onChange} onControls={onControls} />
            </Suspense>
          </EditorBoundary>
        )}
      </div>
    </EditorCard>
  );
}
