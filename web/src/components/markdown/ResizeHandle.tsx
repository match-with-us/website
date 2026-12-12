import { Separator } from "@base-ui/react/separator";
import IconGripHorizontal from "@tabler/icons-react/icons/IconGripHorizontal";
import IconGripVertical from "@tabler/icons-react/icons/IconGripVertical";
import { useRef } from "react";
import { useLocale } from "@/lib/locale";

export function ResizeHandle({
  vertical = false,
  value,
  onChange,
}: {
  vertical?: boolean;
  value: number;
  onChange(value: number): void;
}) {
  const { t } = useLocale();
  const drag = useRef<{ start: number; value: number; scale: number } | null>(null);
  const label = t(vertical ? "markdown.resizeSource" : "markdown.resizeHeight");
  const [min, max, step] = vertical ? [30, 70, 5] : [192, 960, 24];
  const Grip = vertical ? IconGripVertical : IconGripHorizontal;
  function resize(next: number) {
    onChange(Math.max(min, Math.min(max, Math.round(next))));
  }
  return (
    <Separator
      tabIndex={0}
      aria-label={label}
      title={label}
      orientation={vertical ? "vertical" : "horizontal"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={vertical ? `${value}%` : `${value} px`}
      className={`shrink-0 touch-none items-center justify-center bg-muted/40 text-muted-foreground select-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none active:text-link ${vertical ? "hidden w-5 cursor-col-resize border-x @2xl/markdown:flex" : "flex h-6 cursor-row-resize border-t"}`}
      onPointerDown={(event) => {
        const handle = event.currentTarget;
        if (!event.isPrimary || event.button !== 0 || !handle.parentElement) return;
        handle.setPointerCapture(event.pointerId);
        drag.current = {
          start: vertical ? event.clientX : event.clientY,
          value,
          scale: vertical ? 100 / handle.parentElement.clientWidth : 1,
        };
      }}
      onPointerMove={(event) => {
        if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const { value, start, scale } = drag.current;
        resize(value + ((vertical ? event.clientX : event.clientY) - start) * scale);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onKeyDown={(event) => {
        const { key } = event;
        if (key === (vertical ? "ArrowRight" : "ArrowDown")) resize(value + step);
        else if (key === (vertical ? "ArrowLeft" : "ArrowUp")) resize(value - step);
        else if (key === "Home") resize(min);
        else if (key === "End") resize(max);
        else return;
        event.preventDefault();
      }}
    >
      <Grip aria-hidden="true" className="size-4" />
    </Separator>
  );
}
