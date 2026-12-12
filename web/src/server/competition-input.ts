import { z } from "zod";
import { validHttp } from "./config";
import { HttpError } from "./db";

const text = z.string().refine((value) => !value.includes("\0"));
const field = (max: number) =>
  text
    .transform((value) => value.trim())
    .refine((value) => value.length > 0 && [...value].length <= max);
const link = text.refine((value) => [...value].length <= 4096 && validHttp(value));
const tags = z
  .array(text.min(1).max(80))
  .min(1)
  .max(100)
  .refine((keys) => new Set(keys).size === keys.length);
const endpoint = z.strictObject({
  at: z.iso
    .datetime({ offset: true })
    .max(35)
    .refine((value) => {
      const year = new Date(value).getUTCFullYear();
      const offset = value.endsWith("Z") ? 0 : Number(value.slice(-5, -3));
      return !value.startsWith("0000") && year >= 1 && year <= 9999 && offset < 16;
    }),
});
const timezone = text.max(100).refine((zone) => {
  if (!/^[A-Za-z]/.test(zone) || zone === "Local") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
});

const competitionInput = z.object({
  title: field(200),
  summary: field(2000),
  organizer: field(200),
  registrationUrl: z.union([z.literal(""), link]).default(""),
  notes: text.default(""),
  timezone: timezone.default("Asia/Shanghai"),
  start: endpoint,
  end: endpoint,
  sources: z
    .array(
      z.object({
        url: link,
        label: text.refine((value) => [...value].length <= 200).default(""),
      }),
    )
    .min(1)
    .max(32),
  tags: z
    .object({ discipline: tags, type: tags })
    .catchall(tags)
    .refine((value) => !("status" in value) && Object.keys(value).length <= 32),
});

const errors: Record<string, string> = {
  start: "invalid_period",
  end: "invalid_period",
  timezone: "invalid_timezone",
  registrationUrl: "invalid_links",
  sources: "invalid_links",
  tags: "invalid_tags",
};

export function parseCompetition(value: unknown) {
  const result = competitionInput.safeParse(value);
  if (!result.success) {
    const key = String(result.error.issues[0].path[0]);
    throw new HttpError(400, errors[key] ?? "invalid_competition");
  }
  return result.data;
}
