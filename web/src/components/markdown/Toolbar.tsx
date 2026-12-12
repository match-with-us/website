import IconArrowBackUp from "@tabler/icons-react/icons/IconArrowBackUp";
import IconArrowForwardUp from "@tabler/icons-react/icons/IconArrowForwardUp";
import IconBlockquote from "@tabler/icons-react/icons/IconBlockquote";
import IconBold from "@tabler/icons-react/icons/IconBold";
import IconCheckbox from "@tabler/icons-react/icons/IconCheckbox";
import IconCode from "@tabler/icons-react/icons/IconCode";
import IconColumnInsertRight from "@tabler/icons-react/icons/IconColumnInsertRight";
import IconColumnRemove from "@tabler/icons-react/icons/IconColumnRemove";
import IconH2 from "@tabler/icons-react/icons/IconH2";
import IconItalic from "@tabler/icons-react/icons/IconItalic";
import IconLink from "@tabler/icons-react/icons/IconLink";
import IconList from "@tabler/icons-react/icons/IconList";
import IconListNumbers from "@tabler/icons-react/icons/IconListNumbers";
import IconMessageExclamation from "@tabler/icons-react/icons/IconMessageExclamation";
import IconRowInsertBottom from "@tabler/icons-react/icons/IconRowInsertBottom";
import IconRowRemove from "@tabler/icons-react/icons/IconRowRemove";
import IconSourceCode from "@tabler/icons-react/icons/IconSourceCode";
import IconStrikethrough from "@tabler/icons-react/icons/IconStrikethrough";
import IconTablePlus from "@tabler/icons-react/icons/IconTablePlus";
import { useRef, useState } from "react";
import { defaultUrlTransform } from "react-markdown";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLocale } from "@/lib/locale";
import { alertTypes } from "./alerts";
import { type Command, type EditorControls, formats, tableEdits } from "./commands";

const icons = {
  heading: IconH2,
  bold: IconBold,
  italic: IconItalic,
  strike: IconStrikethrough,
  inlineCode: IconCode,
  codeBlock: IconSourceCode,
  blockquote: IconBlockquote,
  bulletList: IconList,
  orderedList: IconListNumbers,
  taskList: IconCheckbox,
  link: IconLink,
  insertAlert: IconMessageExclamation,
  table: IconTablePlus,
  rowAfter: IconRowInsertBottom,
  deleteRow: IconRowRemove,
  columnAfter: IconColumnInsertRight,
  deleteColumn: IconColumnRemove,
  undo: IconArrowBackUp,
  redo: IconArrowForwardUp,
} satisfies Record<Command, typeof IconBold>;

export function Toolbar({ controls }: { controls?: EditorControls | null }) {
  const { t } = useLocale();
  const [url, setUrl] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const linkButton = useRef<HTMLButtonElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const inserting = useRef(false);
  function applyLink() {
    const href = url?.trim();
    if (!href || !defaultUrlTransform(href) || Array.from(href).some((c) => c.charCodeAt(0) < 32)) {
      setInvalid(true);
      return;
    }
    controls?.run("link", href);
    setUrl(null);
  }
  function button(command: Command) {
    const Icon = icons[command];
    const name = t(`markdown.${command}`);
    return (
      <Button
        key={command}
        ref={command === "link" ? linkButton : undefined}
        type="button"
        size="icon-sm"
        variant="ghost"
        title={name}
        aria-label={name}
        disabled={!controls || controls.disabled.has(command)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (command === "link") {
            setInvalid(false);
            setUrl("");
          } else controls?.run(command);
        }}
      >
        <Icon aria-hidden="true" />
      </Button>
    );
  }
  return (
    <div ref={toolbar} className="border-b bg-muted/30 p-2">
      <fieldset aria-label={t("markdown.tools")} className="flex flex-wrap items-center gap-1">
        <ToggleGroup
          multiple
          spacing={1}
          size="sm"
          aria-label={t("markdown.formats")}
          className="contents"
          value={formats.filter((command) => controls?.active.has(command))}
        >
          {formats.map((command) => {
            const Icon = icons[command];
            const name = t(`markdown.${command}`);
            return (
              <ToggleGroupItem
                key={command}
                value={command}
                type="button"
                title={name}
                aria-label={name}
                className="size-9 min-w-0 px-0"
                disabled={!controls || controls.disabled.has(command)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => controls?.run(command)}
              >
                <Icon aria-hidden="true" />
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
        {button("link")}
        <DropdownMenu
          modal={false}
          onOpenChange={(open) => {
            if (open) inserting.current = false;
          }}
        >
          <DropdownMenuTrigger
            render={<Button type="button" variant="ghost" size="icon-sm" />}
            aria-label={t("markdown.insertAlert")}
            title={t("markdown.insertAlert")}
            disabled={!controls || controls.disabled.has("insertAlert")}
          >
            <IconMessageExclamation aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            container={toolbar}
            finalFocus={() => !inserting.current}
            className="w-auto"
          >
            {alertTypes.map((kind) => (
              <DropdownMenuItem
                key={kind}
                onClick={() => {
                  inserting.current = true;
                  // Let the menu finish processing its click before moving focus into Milkdown.
                  queueMicrotask(() => controls?.run("insertAlert", kind));
                }}
              >
                {t(`alerts.${kind}`)}
                <code aria-hidden="true" className="ml-auto text-xs text-muted-foreground">
                  [!{kind.toUpperCase()}]
                </code>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {button("table")}
        {controls &&
          tableEdits.some((cmd) => !controls.disabled.has(cmd)) &&
          tableEdits.map(button)}
        {button("undo")}
        {button("redo")}
      </fieldset>
      {url !== null && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input
            aria-label={t("markdown.linkUrl")}
            aria-invalid={invalid}
            value={url}
            ref={(node) => {
              node?.focus();
            }}
            className="min-w-32 flex-1"
            placeholder="https://"
            onChange={(event) => {
              setInvalid(false);
              setUrl(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                setUrl(null);
                linkButton.current?.focus();
              }
            }}
          />
          <Button type="button" size="sm" onClick={applyLink}>
            {t("markdown.insert")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setUrl(null);
              linkButton.current?.focus();
            }}
          >
            {t("common.cancel")}
          </Button>
          {invalid && (
            <p role="alert" className="basis-full text-sm text-destructive">
              {t("markdown.invalidUrl")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
