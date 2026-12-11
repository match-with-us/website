import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

type Option<T extends string> = { value: T; label: string };

export function OptionsSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  icon,
  fitOptions = false,
}: {
  id?: string;
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  icon?: ReactNode;
  fitOptions?: boolean;
}) {
  return (
    <Select<T>
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger id={id} aria-label={label} className={fitOptions ? undefined : "w-full"}>
        {icon}
        {fitOptions ? (
          <span className="grid text-start">
            {options.map((option) => (
              <span
                key={option.value}
                aria-hidden="true"
                className="invisible col-start-1 row-start-1"
              >
                {option.label}
              </span>
            ))}
            <SelectValue className="col-start-1 row-start-1" />
          </span>
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
