// SPDX-License-Identifier: Apache-2.0
// What in an AGENTS.md looks like a credential, so it is refused before anyone can read it (SPEC §26).

/**
 * An AGENTS.md is read by everyone who can read its document, and by their
 * agents, and it is copied into every document made from a template. An agent
 * writing one has its person's context at hand, so the rule every
 * agent-facing surface states says to put no secret in it; this is the part of
 * that rule the server can enforce. It matches by shape, the way
 * scripts/check-secrets.sh does, so the shapes are written here in a form that
 * does not itself match one. The result names the kind, never the value.
 */
const SHAPES: Array<[RegExp, string]> = [
  [/bsk_[0-9a-f]{32}\.[A-Za-z0-9_-]{20,}/, "a Bikeshed access token"],
  [/-{5}BEGIN (?:[A-Z]+ )?PRIVATE KEY-{5}/, "a private key"],
  [/(?:^|[^A-Z0-9])AKIA[0-9A-Z]{16}(?![0-9A-Z])/, "an AWS access key"],
  [/AIza[0-9A-Za-z_-]{35}/, "a Google API key"],
  [/(?:^|[^A-Za-z0-9])sk-(?:ant-[A-Za-z0-9_-]{20,}|proj-[A-Za-z0-9_-]{20,}|[A-Za-z0-9]{20,})/, "an AI provider's API key"],
  [/(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}/, "a GitHub token"],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, "a Slack token"],
  [/(?:sk|rk)_live_[A-Za-z0-9]{16,}/, "a Stripe secret key"],
  [/"private_key"\s*:\s*"/, "a service-account key"],
];

/** The kind of credential the text holds, or null. */
export function credentialIn(text: string): string | null {
  for (const [re, kind] of SHAPES) if (re.test(text)) return kind;
  return null;
}

/** True for an AGENTS.md at any depth, in any case. */
export function isAgentsFile(rel: string): boolean {
  return /(^|\/)agents\.md$/i.test(rel);
}

/**
 * True for a file an agent reads as its instructions where it lands: an
 * AGENTS.md, a CLAUDE.md or a GEMINI.md at any depth, in any case, since a
 * clone on macOS or Windows reads `agents.md` as `AGENTS.md`. For a path in
 * a repository, where what matters is the name a file gets there, not the one
 * it has in its version: a single-page document titled "Agents" lands as
 * `agents.md` from a page stored as `index.md`.
 */
export function isAgentInstructions(path: string): boolean {
  return /(^|\/)(agents|claude|gemini)\.md$/i.test(path);
}

/** Why the files may not be published, or null: an AGENTS.md among them holds a credential. */
export function credentialRefusal(files: ReadonlyArray<{ rel: string; data?: Buffer }>): string | null {
  for (const f of files) {
    if (!f.data || !isAgentsFile(f.rel)) continue;
    const kind = credentialIn(f.data.toString("utf8"));
    if (kind) {
      return `${f.rel} holds what looks like ${kind}. Everyone who can read this document reads its AGENTS.md, and their agents do too, so a credential never goes in it: take it out and send it again`;
    }
  }
  return null;
}
