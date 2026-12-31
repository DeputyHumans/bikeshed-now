// SPDX-License-Identifier: Apache-2.0
// What leaves a function for Sentry: route words kept, every other name, id and address taken out (SPEC §15, ADR 0059).

/**
 * The rule is a list of words to KEEP, not a list of things to remove.
 *
 * A document's slug is often the confidential part of it ("q3-acquisition-memo"),
 * and it can appear anywhere: in a page's address, a request's, a message, a
 * span's name, a replay's list of pages. Nothing can recognize a slug by its
 * shape, so a path keeps only the segments that are this deployment's own route
 * words and replaces every other one with `:id`. A segment nobody listed is
 * taken out rather than let through; losing a word of context costs less than
 * sending a document's name.
 *
 * `app/src/scrub.ts` is this module's twin, line for line but this comment and
 * the header: the browser and the functions are built apart, so neither can
 * import the other. The two are held together by the shared vectors in
 * `test/fixtures/scrub-vectors.json`, never by comparing one with the other.
 */

/** Path segments that name a route, never a document, folder, person or file. */
export const ROUTE_WORDS: ReadonlySet<string> = new Set([
  ".well-known", "access", "account", "activity", "address", "api", "authorize",
  "callback", "commit", "config", "connect", "content", "d", "design", "designs",
  "docs", "download", "draft", "embed", "embed.html", "everything", "folder",
  "folder-access", "fork", "github", "health", "index.html", "llms.txt", "marking",
  "mcp", "media", "oauth", "organize", "privacy", "publish", "purge", "register",
  "revoke", "robots.txt", "session", "shared", "signup", "sitemap.xml", "skills",
  "suggestion", "team", "team-members", "teams", "template", "templates",
  "templates.md", "terms", "thumb", "token", "tokens", "trash", "trust", "unlock", "verify", "view",
  "visibility",
]);

/** Build output: hashed file names under these are not anybody's content. */
const BUILD_PREFIXES = ["assets", "fonts"];

/** The id Firebase mints for a person (28) and Firestore for a record (20). */
const MINTED_ID = /(?<![A-Za-z0-9])(?=[A-Za-z0-9]*[0-9])(?=[A-Za-z0-9]*[A-Za-z])(?:[A-Za-z0-9]{28}|[A-Za-z0-9]{20})(?![A-Za-z0-9])/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ABSOLUTE_URL = /\b(?:https?|wss?):\/\/[^\s"'<>\\]+/g;
const BUCKET = /\bgs:\/\/[^\s"'<>\\]+/g;
// A path in prose: a slash after a space, a quote, a bracket or an equals sign,
// with any query or fragment after it.
const LOOSE_PATH = /(^|[\s"'(=[,])(\/[A-Za-z0-9._~%!$&*+,;=:@/()-]*)((?:[?#][^\s"'<>]*)?)/g;
// What may end an address in prose without being part of it.
const TRAILING = /[).,;:!?\]]+$/;

/**
 * The names in a resource path with no leading slash: Firestore's
 * projects/p/databases/(default)/documents/docs/d, or a storage object such as
 * docs/d/versions/v. These words are kept; every other segment is an id.
 */
const RESOURCE_WORDS: ReadonlySet<string> = new Set([
  "projects", "databases", "(default)", "documents", "accountMoves", "acl", "addresses",
  "annotations", "bindings", "comments", "docs", "folders", "forks", "githubConnections",
  "githubKicks", "githubLinks", "githubPaths", "linkGrants", "profiles", "public",
  "purgeCodes", "teams", "tokens", "trust", "users", "verifications", "verifyTargets",
  "versions", "viewers", "views", "staging", "blobs", "files",
]);
const RESOURCE_PATH = new RegExp(
  `\\b(?:projects|databases|documents|${[...RESOURCE_WORDS].filter((w) => /^[a-z]/i.test(w)).join("|")})\\/[^\\s"'<>\\\\]+`,
  "g",
);

/** A path with every segment that is not a route word replaced by `:id`. */
export function scrubPath(pathname: string): string {
  const segments = pathname.split("/");
  const first = segments.find((s) => s !== "");
  if (first && BUILD_PREFIXES.includes(first)) return pathname;
  return segments
    .map((segment) => (segment === "" || ROUTE_WORDS.has(segment) ? segment : ":id"))
    .join("/");
}

/**
 * An address with its path scrubbed and its query and fragment dropped.
 *
 * The query can hold a key that opens a document (`?k=`), and a fragment the
 * passage somebody was reading. The host stays: which service failed is the
 * point of the report, and no host here names a document.
 */
export function scrubUrl(raw: string): string {
  try {
    const url = new URL(raw);
    return `${url.protocol}//${url.host}${scrubPath(url.pathname)}`;
  } catch {
    return scrubPath(raw.split(/[?#]/)[0] ?? "");
  }
}

/** Every address, path, email and minted id in some text, taken out. */
export function scrubText(text: string): string {
  return text
    .replace(BUCKET, (match) => "gs://:id" + trailing(match))
    .replace(ABSOLUTE_URL, (match) => scrubUrl(match.replace(TRAILING, "")) + trailing(match))
    .replace(EMAIL, "[email]")
    .replace(RESOURCE_PATH, (match) => scrubResourcePath(match.replace(TRAILING, "")) + trailing(match))
    .replace(LOOSE_PATH, (_, lead: string, path: string, query: string) => {
      const whole = path + query;
      const end = trailing(whole);
      const bare = whole.slice(0, whole.length - end.length).split(/[?#]/)[0] ?? "";
      return lead + scrubPath(bare) + end;
    })
    .replace(MINTED_ID, ":id");
}

function trailing(match: string): string {
  return match.match(TRAILING)?.[0] ?? "";
}

function scrubResourcePath(path: string): string {
  return path
    .split("/")
    .map((segment) => (segment === "" || RESOURCE_WORDS.has(segment) ? segment : ":id"))
    .join("/");
}

/**
 * Keys whose values are code or Sentry's own bookkeeping, not anything a
 * reader wrote or opened. A stack frame's file name is a build file, and a
 * debug id must survive for source maps to apply.
 */
const KEEP_KEYS = new Set([
  "stacktrace", "frames", "debug_meta", "sdk", "modules", "event_id", "trace_id",
  "span_id", "parent_span_id", "replay_id", "release", "dist", "environment",
  "platform", "level", "logger", "timestamp", "start_timestamp", "sid", "status",
  "op", "origin", "sentry.origin", "sentry.op", "sentry.release",
  "sentry.environment", "sentry.sdk.name", "sentry.sdk.version",
]);

/**
 * Keys dropped whole: who the person is, their cookies, a request's query, and
 * the Google Cloud project the functions run in, which names the deployment.
 * A log or a metric carries the person as flat attributes rather than a `user`
 * object, so those keys are named too.
 */
const DROP_KEYS = new Set([
  "user", "user.id", "user.email", "user.name", "user.username",
  "cookies", "query_string", "cloud.project_id",
]);

/** Deeper than any payload the SDK sends; a structure past it is replaced, never passed through. */
const MAX_DEPTH = 16;

/**
 * A scrubbed copy of a Sentry payload: every string scrubbed, `DROP_KEYS`
 * gone, `KEEP_KEYS` as they were.
 *
 * A copy, never an edit, because a payload can hold the caller's own objects:
 * the console integration hands over the very arguments a `console.info` was
 * given, and scrubbing those in place rewrote what the operator's own log
 * printed. The walk is generic on purpose: a field a later SDK version adds is
 * scrubbed without anybody having to know it exists.
 */
export function scrubDeep<T>(value: T, depth = 0): T {
  if (typeof value === "string") return scrubText(value) as T;
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value;
  if (depth > MAX_DEPTH) return "[too deep]" as T;
  if (Array.isArray(value)) return value.map((item: unknown) => scrubDeep(item, depth + 1)) as T;
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (DROP_KEYS.has(key)) continue;
    copy[key] = KEEP_KEYS.has(key) ? item : scrubDeep(item, depth + 1);
  }
  return copy as T;
}

/**
 * Scrub an event the SDK keeps and sends, for the one hook whose return value
 * is ignored (`postprocessEvent`, which a replay's own event passes through).
 * The event is the SDK's, so its top level is replaced by the scrubbed copy's.
 */
export function scrubEventInPlace(event: Record<string, unknown>): void {
  const clean = scrubDeep(event);
  for (const key of Object.keys(event)) delete event[key];
  Object.assign(event, clean);
}
