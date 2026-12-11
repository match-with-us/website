import type { Dimension } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";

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
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">
        {localized(dimension.nameZh, dimension.nameEn)}
      </legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {dimension.tags.map((tag) => {
          const id = `tag-${dimension.key}-${tag.key}`;
          const checked = selected.includes(tag.key);
          return (
            <Label key={tag.key} htmlFor={id} className="w-fit">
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
      </div>
    </fieldset>
  );
}
