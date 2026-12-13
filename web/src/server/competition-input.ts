import { z } from "zod";
import { hasAutomaticStatus } from "../lib/time";
import { validHttp } from "./config";
import { HttpError } from "./db";

const text = z.string().refine((value) => !value.includes("\0"));
const field = (max: number) =>
  text
    .trim()
    .refine((value) => [...value].length <= max)
    .default("");
const link = text
  .trim()
  .refine((value) => !value || ([...value].length <= 4096 && validHttp(value)))
  .default("");
const tags = z
  .array(text.min(1).max(80))
  .max(100)
  .refine((keys) => new Set(keys).size === keys.length);
const endpoint = z
  .strictObject({
    at: z.iso
      .datetime({ offset: true })
      .max(35)
      .refine((value) => {
        const year = new Date(value).getUTCFullYear();
        const offset = value.endsWith("Z") ? 0 : Number(value.slice(-5, -3));
        return !value.startsWith("0000") && year >= 1 && year <= 9999 && offset < 16;
      }),
  })
  .nullable()
  .default(null);
const timezone = text.max(100).refine((zone) => {
  if (!/^[A-Za-z]/.test(zone) || zone === "Local") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
});

export function hashtagLabel(value: string) {
  return value.normalize("NFKC").trim().replace(/^#/, "");
}

const hashtag = text
  .refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value))
  .transform(hashtagLabel)
  .refine((value) => value.length > 0 && [...value].length <= 40 && !/[\s#,]/u.test(value));

const fields = {
  title: field(200),
  summary: field(2000),
  organizer: field(200),
  registrationUrl: link,
  notes: text.default(""),
  timezone: timezone.default("Asia/Shanghai"),
  start: endpoint,
  end: endpoint,
  registrationStart: endpoint,
  registrationEnd: endpoint,
  sources: z
    .array(z.strictObject({ url: link, label: field(200) }).refine((s) => !!(s.url || s.label)))
    .max(32)
    .default([]),
  tags: z
    .object({ discipline: tags.default([]), type: tags.default([]) })
    .catchall(tags)
    .refine((value) => !("status" in value) && Object.keys(value).length <= 32)
    .default({ discipline: [], type: [] }),
  hashtags: z
    .array(hashtag)
    .max(10)
    .default([])
    .transform((labels) => [
      ...new Map(labels.map((label) => [label.toLowerCase(), label])).values(),
    ]),
  review: text.max(8000).optional(),
};

const candidate = z.strictObject(fields);
function validateFields(input: z.output<typeof candidate>, ctx: z.RefinementCtx) {
  const { start, end, registrationStart, registrationEnd } = input;
  if (start && end && !inOrder(start.at, end.at)) {
    ctx.addIssue({ code: "custom", path: ["end"], message: "invalid_period" });
  }
  if (registrationStart && registrationEnd && !inOrder(registrationStart.at, registrationEnd.at)) {
    ctx.addIssue({ code: "custom", path: ["registrationEnd"], message: "invalid_period" });
  }
  if (
    !(
      input.title ||
      input.summary ||
      input.organizer ||
      input.notes.trim() ||
      input.registrationUrl ||
      start ||
      end ||
      registrationStart ||
      registrationEnd ||
      input.sources.length ||
      input.hashtags.length ||
      Object.values(input.tags).some((keys) => keys.length)
    )
  ) {
    ctx.addIssue({ code: "custom", message: "invalid_competition" });
  }
}

// PostgreSQL retains microseconds. Date.parse alone would reject valid sub-millisecond intervals.
function inOrder(start: string, end: string) {
  const delta = Date.parse(end) - Date.parse(start);
  if (delta !== 0) return delta > 0;
  const micros = (value: string) => (value.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return micros(start) < micros(end);
}

export const mcpCompetitionInput = candidate.superRefine(validateFields);
const competitionInput = z
  .object({
    ...fields,
    published: z.boolean().default(true),
    manualStatus: z.enum(["upcoming", "registration", "ongoing", "ended"]).nullable().default(null),
  })
  .superRefine(validateFields);

const errors: Record<string, string> = {
  start: "invalid_period",
  end: "invalid_period",
  registrationStart: "invalid_period",
  registrationEnd: "invalid_period",
  timezone: "invalid_timezone",
  registrationUrl: "invalid_links",
  sources: "invalid_links",
  tags: "invalid_tags",
  hashtags: "invalid_hashtags",
  manualStatus: "invalid_status",
  published: "invalid_publication",
};

export function parseCompetition(value: unknown) {
  const result = competitionInput.safeParse(value);
  if (!result.success) {
    const key = String(result.error.issues[0].path[0]);
    throw new HttpError(400, errors[key] ?? "invalid_competition");
  }
  const input = result.data;
  const automatic = hasAutomaticStatus(input);
  if (automatic) input.manualStatus = null;
  if (input.published) {
    if (!input.title || !input.summary || !input.organizer)
      throw new HttpError(400, "invalid_competition");
    if (!input.tags.discipline.length || !input.tags.type.length)
      throw new HttpError(400, "invalid_tags");
    if (!automatic && !input.manualStatus) throw new HttpError(400, "invalid_status");
    input.review = "";
  }
  return input;
}

export type CompetitionValues = ReturnType<typeof parseCompetition>;
