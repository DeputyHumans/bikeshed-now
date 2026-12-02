// SPDX-License-Identifier: Apache-2.0
// Front matter at the head of a Markdown source: where it ends, and the title it names (SPEC §11).

export interface FrontMatterSplit {
  /** The exact bytes from the start of the source through the closing fence's line break, a BOM included. */
  prefix: string;
  /** Everything after the prefix. `prefix + body` is always the source. */
  body: string;
  kind: "yaml" | "toml" | null;
}

/**
 * Front matter counts only at byte 0 (after an optional BOM): `---` or `+++` alone
 * on a line, closed by the same fence alone on a line. An unclosed fence is not
 * front matter, and a rule further down the page never is.
 */
export function splitFrontMatter(source: string): FrontMatterSplit {
  const m = /^(\uFEFF?)(---|\+\+\+)[ \t]*\r?\n(?:[\s\S]*?\r?\n)??\2[ \t]*(?:\r?\n|$)/.exec(source);
  if (!m) return { prefix: "", body: source, kind: null };
  return { prefix: m[0], body: source.slice(m[0].length), kind: m[2] === "---" ? "yaml" : "toml" };
}

/** The title a front matter block names, read with a line regex: the `yaml` package stays lazy, for designs. */
export function frontMatterTitle(prefix: string): string | null {
  const toml = prefix.replace(/^\uFEFF/, "").startsWith("+++");
  const re = toml ? /^title[ \t]*=[ \t]*(.*?)[ \t]*$/m : /^title[ \t]*:[ \t]*(.*?)[ \t]*$/m;
  const m = re.exec(prefix);
  if (!m) return null;
  let v = m[1];
  const q = /^(["'])([\s\S]*)\1$/.exec(v);
  if (q) v = q[2];
  v = v.trim();
  return v || null;
}
