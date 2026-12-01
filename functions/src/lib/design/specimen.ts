// SPDX-License-Identifier: Apache-2.0
// A design's sample words, specimen.json: what its page shows documents saying in it (SPEC §25).

/**
 * A design's page shows work made in it, its poster first: a landing page,
 * a dashboard, a phone app, posts and ads, an email and printed documents.
 * They say what the design's own `specimen.json` gives them, so a bakery's
 * design shows a bakery's words; a design without one shows neutral words.
 *
 * Every field is optional plain text with a length cap, rendered as text and
 * never as markup. Nothing here is a claim: a pull quote is a line from the
 * document itself, never a customer's, because a page of praise nobody gave
 * would be invented proof.
 */

export const SPECIMEN_SOURCE = "specimen.json";

export interface SpecimenItem {
  label: string;
  amount: string;
}

export interface Specimen {
  /** The made-up business the samples are for. */
  business: string;
  /** What it does, in one line. */
  tagline: string;
  headline: string;
  paragraph: string;
  /** A line from the document, set apart. Never attributed to a person. */
  quote: string;
  figure: string;
  figureLabel: string;
  /** What a button says it does. */
  cta: string;
  items: SpecimenItem[];
  total: string;
}

const LIMITS: Record<Exclude<keyof Specimen, "items">, number> = {
  business: 40,
  tagline: 90,
  headline: 70,
  paragraph: 280,
  quote: 160,
  figure: 16,
  figureLabel: 40,
  cta: 28,
  total: 16,
};
const ITEM_LABEL = 40;
const ITEM_AMOUNT = 14;
const MAX_ITEMS = 4;

/** What a design without a specimen.json says. Its figures add up. */
export const NEUTRAL_SPECIMEN: Specimen = Object.freeze({
  business: "Your business",
  tagline: "What you do, in one line.",
  headline: "Every document in one voice",
  paragraph: "Body text is set for reading at length. Headings, tables, quotes and figures all come from this design, so every document made in it looks as if it came from the same place.",
  quote: "A pull quote sits apart from the text, to slow the reader down.",
  figure: "1,280.00",
  figureLabel: "Due March 14",
  cta: "Send the invoice",
  items: [
    { label: "Design work, 6 hours", amount: "720.00" },
    { label: "Printing, 200 copies", amount: "410.00" },
    { label: "Delivery", amount: "150.00" },
  ],
  total: "1,280.00",
}) as Specimen;

/** One field: plain text, one line, within its cap; a problem otherwise. */
function text(value: unknown, max: number, name: string, problems: string[]): string | null {
  if (value === undefined) return null;
  if (typeof value !== "string") {
    problems.push(`${name} is not text`);
    return null;
  }
  // A no-break space (U+00A0, U+202F) holds a date or a time together, so it stays; any other run of space is one.
  const v = value.replace(/[^\S\u00a0\u202f]+/g, " ").trim();
  if (!v) return null;
  if (/[<>]/.test(v)) {
    problems.push(`${name} holds markup; it is shown as plain text, so it is left out`);
    return null;
  }
  if (v.length > max) {
    problems.push(`${name} is ${v.length} characters, over ${max}`);
    return null;
  }
  return v;
}

/**
 * A specimen.json read: every valid field over the neutral one, and a line
 * for each field that was left out and why. Malformed JSON is all neutral,
 * with one problem.
 */
export function readSpecimen(source: string | undefined): { specimen: Specimen; problems: string[] } {
  if (source === undefined) return { specimen: NEUTRAL_SPECIMEN, problems: [] };
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return { specimen: NEUTRAL_SPECIMEN, problems: ["specimen.json is not valid JSON, so the page shows neutral words"] };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { specimen: NEUTRAL_SPECIMEN, problems: ["specimen.json is not an object, so the page shows neutral words"] };
  }
  const given = data as Record<string, unknown>;
  const problems: string[] = [];
  const out: Specimen = { ...NEUTRAL_SPECIMEN, items: [...NEUTRAL_SPECIMEN.items] };
  for (const key of Object.keys(given)) {
    // `$comment` and its like carry what JSON has no comments for, such as the licence line.
    if (key.startsWith("$")) continue;
    if (key !== "items" && !(key in LIMITS)) problems.push(`${key} is not a specimen field (${[...Object.keys(LIMITS), "items"].join(", ")})`);
  }
  for (const [key, max] of Object.entries(LIMITS) as Array<[keyof typeof LIMITS, number]>) {
    const v = text(given[key], max, key, problems);
    if (v !== null) out[key] = v;
  }
  if (given.items !== undefined) {
    if (!Array.isArray(given.items) || given.items.length === 0 || given.items.length > MAX_ITEMS) {
      problems.push(`items is a list of 1 to ${MAX_ITEMS} {label, amount}`);
    } else {
      const items: SpecimenItem[] = [];
      given.items.forEach((item, i) => {
        const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        if (row.label === undefined) problems.push(`items[${i}].label is missing`);
        if (row.amount === undefined) problems.push(`items[${i}].amount is missing`);
        const label = text(row.label, ITEM_LABEL, `items[${i}].label`, problems);
        const amount = text(row.amount, ITEM_AMOUNT, `items[${i}].amount`, problems);
        if (label && amount) items.push({ label, amount });
      });
      if (items.length === given.items.length) out.items = items;
    }
  }
  return { specimen: out, problems };
}
