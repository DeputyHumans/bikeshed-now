// SPDX-License-Identifier: Apache-2.0
// A design's VOICE.md: its front matter read for the preview, its body left as Markdown (SPEC §25).

import type * as Yaml from "yaml";

/**
 * VOICE.md is brand-kit's format: YAML front matter holding tone axes, traits,
 * a glossary, mechanics, naming and negatives, then Markdown. Only the front
 * matter is read, and only the keys below; the body is Markdown already and the
 * preview renders it with the Markdown renderer. A VOICE.md that cannot be read
 * is a finding, never a refusal, because a design is useful without one.
 */

export const VOICE_MAX_BYTES = 256 * 1024;

export interface VoiceSettings {
  reference?: string;
  axes: Array<{ left: string; right: string; value: number }>;
  traits: Array<{ trait: string; butNot?: string }>;
  glossary: Array<{ term: string; use?: string; avoid?: string }>;
  mechanics: Array<{ name: string; value: string }>;
  naming?: { pattern?: string; examples: string[] };
  negatives: Array<{ name: string; text: string }>;
}

export interface Voice {
  settings: VoiceSettings;
  /** The Markdown after the front matter. */
  body: string;
  /** The front matter as written, so the source editor can show it. */
  frontMatter: string | null;
  problems: string[];
}

const text = (v: unknown): string | undefined =>
  typeof v === "string" ? v.trim().slice(0, 2000) || undefined : typeof v === "number" || typeof v === "boolean" ? String(v) : undefined;

const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Front matter and body, split the way DESIGN.md's own parser splits them. */
export function splitFrontMatter(source: string): { frontMatter: string | null; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  if (!m) return { frontMatter: null, body: source };
  return { frontMatter: m[1], body: source.slice(m[0].length) };
}

export function readVoice(source: string): Voice {
  const problems: string[] = [];
  const empty: VoiceSettings = { axes: [], traits: [], glossary: [], mechanics: [], negatives: [] };
  if (Buffer.byteLength(source) > VOICE_MAX_BYTES) {
    return { settings: empty, body: "", frontMatter: null, problems: [`VOICE.md is over ${VOICE_MAX_BYTES / 1024} KB, so it is not read.`] };
  }
  const { frontMatter, body } = splitFrontMatter(source);
  if (frontMatter === null) return { settings: empty, body, frontMatter, problems };
  let raw: Record<string, unknown> = {};
  try {
    // Loaded here, not at the top: no function but the ones handling a design pays for it.
    const yaml = require("yaml") as typeof Yaml;
    raw = record(yaml.parse(frontMatter, { maxAliasCount: 50, prettyErrors: false }));
  } catch (e) {
    problems.push(`VOICE.md's settings could not be read: ${(e as Error).message.split("\n")[0].slice(0, 200)}`);
    return { settings: empty, body, frontMatter, problems };
  }
  const settings: VoiceSettings = { ...empty };
  const reference = text(raw.reference);
  if (reference) settings.reference = reference;
  for (const [axis, value] of Object.entries(record(raw.axes))) {
    // The four tone dimensions are each two ends joined at their first hyphen: "enthusiastic-matter-of-fact".
    const cut = axis.indexOf("-");
    const [left, right] = cut > 0 ? [axis.slice(0, cut), axis.slice(cut + 1)] : [axis, ""];
    const n = Number(value);
    if (left && right && Number.isFinite(n)) settings.axes.push({ left, right, value: Math.max(1, Math.min(5, Math.round(n))) });
  }
  for (const [trait, value] of Object.entries(record(raw.traits))) {
    const butNot = text(record(value).butNot);
    settings.traits.push(butNot ? { trait, butNot } : { trait });
  }
  for (const [term, value] of Object.entries(record(raw.glossary))) {
    const v = record(value);
    settings.glossary.push({ term, ...(text(v.use) ? { use: text(v.use) } : {}), ...(text(v.avoid) ? { avoid: text(v.avoid) } : {}) });
  }
  for (const [name, value] of Object.entries(record(raw.mechanics))) {
    const v = text(value);
    if (v) settings.mechanics.push({ name, value: v });
  }
  const naming = record(raw.naming);
  if (Object.keys(naming).length) {
    const examples = Array.isArray(naming.examples) ? naming.examples.map(text).filter((e): e is string => !!e).slice(0, 20) : [];
    settings.naming = { ...(text(naming.pattern) ? { pattern: text(naming.pattern) } : {}), examples };
  }
  for (const [name, value] of Object.entries(record(raw.negatives))) {
    const t = text(record(value).text) ?? text(value);
    if (t) settings.negatives.push({ name, text: t });
  }
  return { settings, body, frontMatter, problems };
}
