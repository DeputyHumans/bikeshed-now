// SPDX-License-Identifier: Apache-2.0
// Front matter at the head of a Markdown source: where it ends, and the title it names (SPEC §11).

export interface FrontMatterSplit {
  /** The exact bytes from the start of the source through the closing fence's line break, a BOM included. */
  prefix: string;
  /** Everything after the prefix. `prefix + body` is always the source. */
  body: string;
  kind: "yaml" | "toml" | null;
}

/** A fence at byte 0, the lines inside it (each with its line break), and the same fence closing it. */
const FENCED = /^(﻿?)(---|\+\+\+)[ \t]*\r?\n((?:[\s\S]*?\r?\n)??)\2[ \t]*(?:\r?\n|$)/;

/**
 * A line front matter is made of: a YAML `key:` or TOML `key =` (a key quoted,
 * or a word that may be dotted), an indented continuation, a `- item`, a `#`
 * comment, or a TOML `[table]` header. Prose between two rules is none of
 * these, or has a line that is not.
 */
const FRONT_MATTER_LINE =
  /^(?:(?:"[^"\n]*"|'[^'\n]*'|[\p{L}\p{N}_$@][\p{L}\p{N}_.$@/-]*)[ \t]*(?::(?:[ \t]|$)|=)|[ \t]|-(?:[ \t]|$)|#|\[\[?[^\]\n]+\]\]?[ \t]*$)/u;

/**
 * Front matter counts only at byte 0 (after an optional BOM): `---` or `+++` alone
 * on a line, closed by the same fence alone on a line, with nothing between
 * them but what front matter is made of, its first line not blank. A document
 * may open with a rule, and a rule further down then closes no front matter:
 * what lies between them is the page. An unclosed fence is not front matter,
 * and a rule further down the page never is.
 */
export function splitFrontMatter(source: string): FrontMatterSplit {
  const m = FENCED.exec(source);
  if (!m) return { prefix: "", body: source, kind: null };
  const lines = m[3] === "" ? [] : m[3].replace(/\r?\n$/, "").split(/\r?\n/);
  const shaped = (lines.length === 0 || lines[0].trim() !== "") && lines.every((line) => line.trim() === "" || FRONT_MATTER_LINE.test(line));
  if (!shaped) return { prefix: "", body: source, kind: null };
  return { prefix: m[0], body: source.slice(m[0].length), kind: m[2] === "---" ? "yaml" : "toml" };
}

/**
 * The title a front matter block names, read with a line regex: the `yaml`
 * package stays lazy, for designs. A quoted value is its quotes' content; an
 * unquoted one ends at a ` #` comment. A block scalar (`|`, `>-` …) is not read,
 * so the heading names the page instead. Runs of whitespace are one space.
 *
 * Nothing here looks for the end of a run of spaces from every space in it:
 * a pattern that did took two seconds over forty thousand of them.
 */
export function frontMatterTitle(prefix: string): string | null {
  const toml = prefix.replace(/^﻿/, "").startsWith("+++");
  const m = (toml ? /^title[ \t]*=[ \t]*(.*)$/m : /^title[ \t]*:[ \t]*(.*)$/m).exec(prefix);
  if (!m) return null;
  const raw = trimEnd(m[1]);
  const quoted = /^(["'])(.*?)\1[ \t]*(?:#.*)?$/.exec(raw);
  let v: string;
  if (quoted) v = quoted[2];
  else if (/^[|>][-+0-9]*$/.test(raw)) return null;
  else v = beforeComment(raw);
  v = v.replace(/\s+/g, " ").trim();
  return v || null;
}

const isSpace = (c: string | undefined): boolean => c === " " || c === "\t";

/** A line less the spaces and tabs at its end. */
function trimEnd(line: string): string {
  let end = line.length;
  while (end > 0 && isSpace(line[end - 1])) end--;
  return line.slice(0, end);
}

/** A value less its comment: from the first `#` that starts it or follows a space. */
function beforeComment(value: string): string {
  for (let at = value.indexOf("#"); at >= 0; at = value.indexOf("#", at + 1)) {
    if (at === 0 || isSpace(value[at - 1])) return value.slice(0, at);
  }
  return value;
}
