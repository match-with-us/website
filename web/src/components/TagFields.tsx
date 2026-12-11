import IconCheck from "@tabler/icons-react/icons/IconCheck";
import type { ReactNode } from "react";
import type { Dimension } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";

const choiceClass =
  "flex w-fit items-center gap-2 text-sm leading-none font-medium tracking-normal normal-case";

export function TagGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">{children}</div>
    </fieldset>
  );
}

// The initial directory offers real navigation before client-side filtering starts.
export function TagFilterLink({
  name,
  href,
  checked,
}: {
  name: string;
  href: string;
  checked: boolean;
}) {
  return (
    <a className={choiceClass} href={href}>
      <span
        aria-hidden
        className="grid size-4.5 shrink-0 place-items-center border border-input data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground"
        data-checked={checked ? "" : undefined}
      >
        {checked && <IconCheck className="size-3.5" />}
      </span>
      {name}
    </a>
  );
}
export function TagFields({
  dimension,
  selected,
  onChange,
}: {
  dimension: Dimension;
  selected: string[];
  onChange?: (next: string[]) => void;
}) {
  const { localized } = useLocale();
  return (
    <TagGroup title={localized(dimension.nameZh, dimension.nameEn)}>
      {dimension.tags.map((tag) => {
        const id = `tag-${dimension.key}-${tag.key}`;
        const checked = selected.includes(tag.key);
        return (
          <Label key={tag.key} htmlFor={id} className={choiceClass}>
            <Checkbox
              id={id}
              name={`tag-${dimension.key}`}
              value={tag.key}
              {...(onChange
                ? {
                    checked,
                    onCheckedChange: (value: boolean) =>
                      onChange(
                        value ? [...selected, tag.key] : selected.filter((k) => k !== tag.key),
                      ),
                  }
                : { defaultChecked: checked })}
            />
            {localized(tag.nameZh, tag.nameEn)}
          </Label>
        );
      })}
    </TagGroup>
  );
}
