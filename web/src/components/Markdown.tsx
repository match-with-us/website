import IconMaximize from "@tabler/icons-react/icons/IconMaximize";
import IconMinimize from "@tabler/icons-react/icons/IconMinimize";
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
import { ResizeHandle } from "./markdown/ResizeHandle";
import { SourceEditor } from "./markdown/SourceEditor";
import { Toolbar } from "./markdown/Toolbar";
import { Button } from "./ui/button";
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
    <section
      aria-label={t("markdown.preview")}
      className="h-full min-w-0 flex-1 overflow-auto overscroll-contain p-3"
    >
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
  const card = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [height, setHeight] = useState(336);
  const [placeholder, setPlaceholder] = useState<number>();
  const fullScreen = placeholder !== undefined;
  const label = t(fullScreen ? "markdown.exitFullScreen" : "markdown.fullScreen");
  const Icon = fullScreen ? IconMinimize : IconMaximize;

  // Keep the same editor mounted so that undo, selection and the draft survive a toggle.
  useLayoutEffect(() => {
    const editor = card.current;
    if (!fullScreen || !editor) return;
    const trigger = toggle.current;
    const siblings: HTMLElement[] = [];
    for (let node: HTMLElement = editor; node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          siblings.push(sibling);
        }
      }
      if (node.parentElement === document.body) break;
    }
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const input = editor.querySelector<HTMLElement>('[contenteditable="true"], textarea');
    (input ?? trigger)?.focus({ preventScroll: true });
    // Nested controls (including Base UI's document listener) handle Escape first.
    function exit(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        setPlaceholder(undefined);
      }
    }
    window.addEventListener("keydown", exit);
    return () => {
      window.removeEventListener("keydown", exit);
      root.style.overflow = overflow;
      for (const sibling of siblings) sibling.inert = false;
      // React restores the previous text selection during the same DOM commit.
      queueMicrotask(() => trigger?.focus({ preventScroll: true }));
    };
  }, [fullScreen]);

  return (
    <div className="min-w-0" style={{ height: placeholder }}>
      <Card
        ref={card}
        data-slot="markdown-editor"
        role={fullScreen ? "dialog" : undefined}
        aria-modal={fullScreen || undefined}
        aria-label={fullScreen ? t("markdown.notes") : undefined}
        className={`@container/markdown min-w-0 gap-0 py-0 shadow-none ${fullScreen ? "fixed inset-0 z-40 h-dvh pb-[env(safe-area-inset-bottom)]" : "border"}`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 py-1 pr-2 pl-3">
          <h3 className="text-sm font-semibold">{t("markdown.notes")}</h3>
          <Button
            ref={toggle}
            type="button"
            variant="ghost"
            size="icon-sm"
            title={label}
            aria-label={label}
            onClick={() => setPlaceholder(fullScreen ? undefined : card.current?.offsetHeight)}
          >
            <Icon aria-hidden="true" className="size-4" />
          </Button>
        </div>
        <div className={fullScreen ? "max-h-[40dvh] shrink-0 overflow-auto" : undefined}>
          <Toolbar controls={controls} />
        </div>
        <div className="min-h-0 grow" style={{ height: fullScreen ? 0 : height }}>
          {children}
        </div>
        {!fullScreen && <ResizeHandle value={height} onChange={setHeight} />}
      </Card>
    </div>
  );
}

function SplitBody({ children, preview }: { children: ReactNode; preview: ReactNode }) {
  const { t } = useLocale();
  const [width, setWidth] = useState(50);
  return (
    <div className="flex h-full">
      <div className="hidden min-w-0 flex-col @2xl/markdown:flex" style={{ width: `${width}%` }}>
        <p className="px-3 pt-3 text-xs font-semibold text-muted-foreground">
          {t("markdown.source")}
        </p>
        {children}
      </div>
      <ResizeHandle vertical value={width} onChange={setWidth} />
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
  const { t } = useLocale();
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
  const source = <SourceEditor value={draft} onChange={onChange} onControls={onControls} />;
  return (
    <EditorCard controls={controls}>
      <div ref={body} className="h-full [--split:0] @2xl/markdown:[--split:1]">
        {wide !== false ? (
          <SplitBody preview={preview}>
            {wide ? (
              source
            ) : (
              <textarea
                readOnly
                aria-label={t("markdown.notes")}
                value={draft}
                className="min-h-0 w-full flex-1 resize-none p-3 font-mono"
              />
            )}
          </SplitBody>
        ) : (
          <EditorBoundary fallback={source}>
            <Suspense fallback={<Preview>{preview}</Preview>}>
              <RichEditor initialValue={draft} onChange={onChange} onControls={onControls} />
            </Suspense>
          </EditorBoundary>
        )}
      </div>
    </EditorCard>
  );
}
