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
