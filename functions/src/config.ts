// SPDX-License-Identifier: Apache-2.0
// Every tunable the functions share: region, limits, bucket, secrets (SPEC §8).

import { defineSecret } from "firebase-functions/params";

/** FIXED. Hosting rewrites only reach functions in us-central1. */
export const REGION = "us-central1";

/** Session cookie lifetime. */
export const SESSION_EXPIRES_MS = 5 * 24 * 60 * 60 * 1000;

/** The only cookie Firebase Hosting forwards to a function. */
export const SESSION_COOKIE_NAME = "__session";

/** Upper bound on a bundle held in memory at upload or commit time. */
export const MAX_BUNDLE_BYTES = 25 * 1024 * 1024;

/**
 * The most one picture, film or recording may be (SPEC §24, ADR 0038). It is
 * sent straight to Storage through an upload session, never in a request
 * body, which Cloud Run caps at 32 MiB and Hosting cuts at 60 s.
 */
export const MAX_MEDIA_FILE_BYTES = 200 * 1024 * 1024;

/** The most one version may hold in all, its media included. */
export const MAX_VERSION_BYTES = 500 * 1024 * 1024;

/**
 * How long a staged upload may wait for the publish that names it. The
 * bucket's lifecycle rule removes it a day after it was made either way.
 */
export const STAGING_TTL_MS = 24 * 60 * 60 * 1000;

/** Each chunk of a resumable upload: a multiple of 256 KiB, as Storage requires. */
export const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;

/**
 * Upper bound on the files in one bundle. Every file is a Storage write at
 * publish and a function call per reader who loads it, so 25 MB of
 * one-byte files would be millions of both from one upload.
 */
export const MAX_BUNDLE_FILES = 2000;

/**
 * Largest active-time delta a single reading heartbeat may contribute. The
 * client beats every 60s, so anything past a few minutes is a stale tab, a clock
 * jump, or a forged payload — clamp rather than trust it.
 */
export const MAX_BEAT_MS = 5 * 60 * 1000;

/** Hard ceiling on one reading session, so a pinned tab cannot inflate totals. */
export const MAX_SESSION_MS = 8 * 60 * 60 * 1000;

/** How long a verification code is valid. Short, because it is re-issuable. */
export const VERIFY_TTL_MS = 15 * 60 * 1000;

/** How long something stays in the Trash before the daily job deletes it forever (SPEC §4, ADR 0025). */
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** How long a code to delete from the Trash is valid: one sitting, not one day. */
export const PURGE_CODE_TTL_MS = 10 * 60 * 1000;

/** Minimum gap between two comment notifications to the same person about the same doc. */
export const COMMENT_EMAIL_COOLDOWN_MS = 30 * 60 * 1000;

/** At most one "sync paused" email a day to a folder's owner for each folder (SPEC §14). */
export const PAUSE_MAIL_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Cache lifetime for non-private content. Also the revocation latency (SPEC §17). */
export const PUBLIC_CACHE_SECONDS = 300;

/**
 * The Resend API key.
 *
 * A Firebase secret rather than an env var, so it never lands on disk. Email is
 * OPTIONAL by design: with no key configured every send is a logged no-op and
 * the app behaves exactly as it does with one. That is the path CI exercises,
 * and it is why the quickstart does not require a Resend account.
 */
export const RESEND_API_KEY = defineSecret("RESEND_API_KEY");

/** Project id, as the runtime reports it. */
export function projectId(): string {
  return process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || "";
}

/**
 * The private content bucket.
 *
 * The Firebase DEFAULT bucket is deliberately never assumed. Its name changed:
 * `${projectId}.appspot.com` is wrong for projects created after 2024, and
 * `.firebasestorage.app` is wrong for those created before. Guessing either way
 * means writes land in a bucket nobody reads, or deletes remove nothing while
 * reporting success. So: explicit env var first, then a derived name that
 * `setup.mjs` actually creates. Opting into the Firebase default bucket is
 * supported — you set BIKESHED_BUCKET to it, deliberately.
 */
export function bucketName(): string {
  const explicit = process.env.BIKESHED_BUCKET;
  if (explicit && explicit.length > 0) return explicit;
  return `${projectId()}-content`;
}

/** Public origin for links in email and sitemap.xml. */
export function publicOrigin(): string {
  const configured = process.env.BIKESHED_PUBLIC_ORIGIN;
  if (configured && configured.length > 0) return configured.replace(/\/+$/, "");
  const id = projectId();
  return id ? `https://${id}.web.app` : "";
}

/**
 * The address transactional email is sent FROM.
 *
 * Separate from `publicOrigin()` on purpose, because the domain a deployment
 * SERVES from and the one it is allowed to SEND from are not the same thing and
 * usually cannot be. A default Firebase deployment serves on `*.web.app`, which
 * no one can verify with an email provider — so deriving the sender from the
 * serving origin made email structurally impossible on exactly the deployments
 * most likely to be someone's first.
 *
 * Unset, it falls back to the old behaviour: noreply@<publicOrigin host>. That
 * keeps a deployment whose serving domain IS its verified sending domain
 * working with no configuration.
 */
export function mailFrom(): string {
  const configured = process.env.BIKESHED_MAIL_FROM;
  if (configured && configured.trim().length > 0) return configured.trim();
  const host = publicOrigin().replace(/^https?:\/\//, "") || "localhost";
  return `Bikeshed <noreply@${host}>`;
}

/** One sentence for someone the allowlist rejected. Never the allowlist itself. */
export function signInHint(): string {
  return process.env.BIKESHED_SIGN_IN_HINT || "";
}

/**
 * Who may trust a document for everyone (ADR 0021): `BIKESHED_SUPERADMINS`,
 * addresses separated by commas or spaces, lowercased. Deployment
 * configuration, never committed. Unset means nobody — the safe default.
 */
export function superadmins(): ReadonlySet<string> {
  const raw = process.env.BIKESHED_SUPERADMINS ?? "";
  return new Set(
    raw
      .split(/[\s,]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0),
  );
}

/**
 * Who may use GitHub sync (SPEC §27): `BIKESHED_GITHUB_SYNC`, `off`,
 * `superadmins` or `everyone`. Read on each call, trimmed and lower-cased; absent
 * or anything else, a misspelling included, means `off`, so a typo can never
 * widen who may use it.
 */
export function githubSync(): "off" | "superadmins" | "everyone" {
  const v = (process.env.BIKESHED_GITHUB_SYNC ?? "").trim().toLowerCase();
  return v === "superadmins" || v === "everyone" ? v : "off";
}

/*
 * The GitHub App's three secrets. `github` binds all three and
 * `githubReconcile` the private key alone (endpoints/runtime.ts,
 * endpoints/triggers.ts). Every functions deploy checks that each one exists
 * and has a version, bound or not, as for any declared secret; only the
 * emulator skips the check. `setup.mjs` creates each holding a single space,
 * which reads as no value, so never delete one while it is declared here.
 */
/** The GitHub App's private key, for signing the app's own token. */
export const GITHUB_APP_PRIVATE_KEY = defineSecret("GITHUB_APP_PRIVATE_KEY");
/** The secret GitHub signs webhook deliveries with. */
export const GITHUB_WEBHOOK_SECRET = defineSecret("GITHUB_WEBHOOK_SECRET");
/** The GitHub App's OAuth client secret. */
export const GITHUB_CLIENT_SECRET = defineSecret("GITHUB_CLIENT_SECRET");

/** The GitHub App's id (`BIKESHED_GITHUB_APP_ID`). Deployment configuration, never committed; empty when unset. */
export function githubAppId(): string {
  return (process.env.BIKESHED_GITHUB_APP_ID ?? "").trim();
}

/** The GitHub App's OAuth client id (`BIKESHED_GITHUB_CLIENT_ID`). Deployment configuration; empty when unset. */
export function githubClientId(): string {
  return (process.env.BIKESHED_GITHUB_CLIENT_ID ?? "").trim();
}

/** The GitHub App's URL slug (`BIKESHED_GITHUB_APP_SLUG`), which names its install page. Deployment configuration; empty when unset. */
export function githubAppSlug(): string {
  return (process.env.BIKESHED_GITHUB_APP_SLUG ?? "").trim();
}

/**
 * The identity issuers whose assertions may connect an app for one of this
 * deployment's people (ADR 0026): `BIKESHED_ID_JAG_ISSUERS`, exact https issuer
 * URLs separated by commas or spaces. Kept byte for byte, because the `iss` of
 * an assertion is compared that way. Deployment configuration, never
 * committed: an issuer URL names the organisation it belongs to. Unset means
 * none, and the grant is neither accepted nor advertised.
 */
export function idJagIssuers(): readonly string[] {
  const raw = process.env.BIKESHED_ID_JAG_ISSUERS ?? "";
  const out = new Set<string>();
  for (const entry of raw.split(/[\s,]+/)) {
    if (!entry) continue;
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      continue;
    }
    if (url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash) out.add(entry);
  }
  return [...out];
}

/**
 * The address domains a trusted issuer may vouch for (ADR 0026):
 * `BIKESHED_ID_JAG_DOMAINS`, e.g. `example.com,example.org`, separated by
 * commas or spaces, a leading `@` and case ignored. An assertion's address must
 * be at one of them exactly; a subdomain is not its parent.
 *
 * REQUIRED with issuers: unset means none, and the grant is then neither
 * accepted nor advertised. An issuer the deployment trusts could otherwise
 * connect any account here by asserting its address, an administrator's
 * included, and a leaked signing key would reach every account at once.
 */
export function idJagDomains(): readonly string[] {
  const raw = process.env.BIKESHED_ID_JAG_DOMAINS ?? "";
  const out = new Set<string>();
  for (const entry of raw.split(/[\s,]+/)) {
    const domain = entry.replace(/^@/, "").toLowerCase();
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) out.add(domain);
  }
  return [...out];
}

/** True inside the Firebase emulator suite. */
export function isEmulated(): boolean {
  return process.env.FUNCTIONS_EMULATOR === "true";
}
