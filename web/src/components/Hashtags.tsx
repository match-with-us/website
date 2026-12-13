import IconFilter from "@tabler/icons-react/icons/IconFilter";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconX from "@tabler/icons-react/icons/IconX";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { AppLink } from "./common";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const chip =
  "inline-flex max-w-full items-center gap-1 bg-muted px-2 py-1 text-xs font-medium text-link [overflow-wrap:anywhere] hover:underline";

export function HashtagLinks({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <AppLink
          key={tag}
          href={`/competition?${new URLSearchParams({ hashtag: tag, status: "upcoming,registration,ongoing,ended" })}`}
          className={chip}
        >
          #{tag}
        </AppLink>
      ))}
    </div>
  );
}

function canonical(tag: string) {
  return tag.normalize("NFKC").toLowerCase();
}

export function HashtagField({
  tags,
  onChange,
  filter = false,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  filter?: boolean;
}) {
  const { t } = useLocale();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [prefix, setPrefix] = useState("");
  const [composing, setComposing] = useState(false);
  const tag = value.normalize("NFKC").trim().replace(/^#/, "");
  const invalid = [...tag].length > 40 || /[#\s,\p{Cc}\p{Cf}]/u.test(tag);
  const query = composing || invalid ? "" : tag;
  useEffect(() => {
    const timer = setTimeout(() => setPrefix(query), 200);
    return () => clearTimeout(timer);
  }, [query]);
  const results = useQuery({
    queryKey: ["hashtags", prefix],
    queryFn: () => api<string[]>(`/hashtags?${new URLSearchParams({ q: prefix })}`),
    enabled: !!prefix && prefix === query,
    retry: false,
    staleTime: 30_000,
  });
  const has = (name: string) => tags.some((item) => canonical(item) === canonical(name));
  const suggestions = prefix === query ? results.data?.filter((item) => !has(item)) : [];
  function add(next: string) {
    if (!next || invalid || tags.length >= 10) return;
    if (!has(next)) onChange([...tags, next]);
    setValue("");
    input.current?.focus();
  }
  const id = filter ? "filter-hashtag" : "hashtags";
  const Icon = filter ? IconFilter : IconPlus;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{t("hashtags.label")}</Label>
      <div className="flex gap-1.5">
        <Input
          id={id}
          value={value}
          ref={input}
          placeholder={t("hashtags.placeholder")}
          disabled={tags.length >= 10}
          aria-invalid={!composing && invalid}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (composing || e.nativeEvent.isComposing) return;
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(tag);
            }
            if (e.key === "Escape") setValue("");
            if (e.key === "Backspace" && !value && tags.length) onChange(tags.slice(0, -1));
          }}
          autoComplete="off"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t(filter ? "hashtags.filter" : "hashtags.add")}
          disabled={!tag || invalid || composing || tags.length >= 10}
          onClick={() => add(tag)}
        >
          <Icon />
        </Button>
      </div>
      {!filter && tag && !has(tag) && <input type="hidden" name="pendingHashtag" value={tag} />}
      {invalid && !composing ? (
        <p role="alert" className="text-sm text-destructive">
          {t("hashtags.invalid")}
        </p>
      ) : (
        (tags.length >= 10 || !filter) && (
          <p className="text-sm text-muted-foreground">
            {t(tags.length >= 10 ? "hashtags.limit" : "hashtags.help")}
          </p>
        )
      )}
      {!!suggestions?.length && (
        <fieldset className="min-w-0 border-l-2 border-link pl-2">
          <legend className="mb-1 text-xs text-muted-foreground">
            {t("hashtags.suggestions")}
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((item) => (
              <button type="button" key={item} className={chip} onClick={() => add(item)}>
                #{item}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {!!tags.length && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={t("hashtags.remove", { tag: item })}
              className={chip}
              onClick={() => onChange(tags.filter((v) => v !== item))}
            >
              <span>#{item}</span>
              <IconX size={13} className="shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
