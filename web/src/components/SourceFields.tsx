import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useState } from "react";
import type { Competition } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Button } from "./ui/button";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

export function SourceFields({ initial }: { initial?: Competition["sources"] }) {
  const { t } = useLocale();
  const [rows, setRows] = useState(() =>
    (initial?.length ? initial : [{ url: "", label: "" }]).map((s, key) => ({ ...s, key })),
  );
  return (
    <section className="grid gap-5 border-t pt-6">
      <div className="space-y-2">
        <h2>{t("editor.sources")}</h2>
        <p className="text-sm text-muted-foreground">{t("editor.sourceHint")}</p>
      </div>
      {rows.map((s, i) => (
        <div
          className="grid min-w-0 gap-3 @lg/editor:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] @lg/editor:items-end"
          key={s.key}
        >
          <Field>
            <FieldLabel htmlFor={`source-${s.key}`}>
              {i ? t("editor.sourceUrlNumbered", { number: i + 1 }) : t("editor.sourceUrl")}
            </FieldLabel>
            <Input
              id={`source-${s.key}`}
              name="sourceUrl"
              maxLength={4096}
              defaultValue={s.url}
              type="url"
              placeholder="https://"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`label-${s.key}`}>
              {i ? t("editor.linkLabelNumbered", { number: i + 1 }) : t("editor.linkLabel")}
            </FieldLabel>
            <Input
              id={`label-${s.key}`}
              name="sourceLabel"
              maxLength={200}
              defaultValue={s.label}
            />
          </Field>
          {rows.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("editor.removeSource", { number: i + 1 })}
              onClick={() => setRows((list) => list.filter((row) => row.key !== s.key))}
            >
              <IconTrash />
            </Button>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={rows.length >= 32}
        onClick={() =>
          setRows((list) => [...list, { url: "", label: "", key: list[list.length - 1].key + 1 }])
        }
      >
        <IconPlus />
        {t("editor.addSource")}
      </Button>
    </section>
  );
}
