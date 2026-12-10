// SPDX-License-Identifier: Apache-2.0
// The one place a client calls an endpoint (SPEC §2).

/**
 * Eight modules call an endpoint and need the same four things: the
 * same-origin credential, a parsed error message, a typed 409, and a sentence a
 * person can act on. Nine copies of that is how the wording drifts until one
 * screen says "Forbidden" and another says "You do not have access".
 *
 * Deliberately thin. It adds no retry, no queue and no cache: a failed share
 * should surface immediately, and a retry that silently succeeds later is worse
 * than an error the person can see.
 */

/** A 409 the caller is expected to branch on rather than merely display. */
export class ConflictError extends Error {
  constructor(
    message: string,
    readonly detail: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ConflictError";
  }
}

export class ApiError extends Error {
  /** What a refusal lists beside its sentence, when the server lists any: the names it will not take (SPEC §27). */
  readonly names?: string[];
  /** A code beside the sentence, for a refusal the app says in its own words: a pause the system made (SPEC §27). */
  readonly reason?: string;
  /** The folders a refusal over names asks to have renamed, each with what is wrong with its name, so a dialog can rename each where it stands (SPEC §27). */
  readonly folders?: { id: string; name: string; why: string }[];

  constructor(
    message: string,
    readonly status: number,
    names?: string[],
    reason?: string,
    folders?: { id: string; name: string; why: string }[],
  ) {
    super(message);
    this.name = "ApiError";
    if (names && names.length > 0) this.names = names;
    if (reason) this.reason = reason;
    if (folders && folders.length > 0) this.folders = folders;
  }
}

async function messageFrom(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    /* keep the fallback */
  }
  return fallback;
}

export interface ApiOptions {
  /** Shown for a 403. The generic wording is rarely the useful one. */
  forbidden?: string;
  /**
   * A 403 from this endpoint may say why, to someone allowed to know: a
   * member told what they may not change (SPEC §2). Said as it is when it
   * does, and `forbidden` when it says nothing, as a 403 to a stranger does.
   */
  speaks?: boolean;
  fallback?: string;
}

/** A server's reason, which starts lower case to sit mid-sentence, as a sentence on its own. */
const asSentence = (message: string) => message.charAt(0).toUpperCase() + message.slice(1);

/** POST JSON to an endpoint and return its JSON reply. */
export async function post<T>(
  path: string,
  body: unknown,
  opts: ApiOptions = {},
): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
  return reply<T>(res, opts);
}

/** GET an endpoint, with the query given, and return its JSON reply. */
export async function get<T>(
  path: string,
  query: Record<string, string>,
  opts: ApiOptions = {},
): Promise<T> {
  const res = await fetch(`${path}?${new URLSearchParams(query)}`, {
    credentials: "same-origin",
  });
  return reply<T>(res, opts);
}

/** What a 401 to a decision made with the ID token says: the token on screen ran out, or the account changed. */
export const SIGN_IN_AGAIN = "Your sign-in has expired. Sign in again to continue.";

export interface IdTokenOptions {
  /** Shown for a 403 that carries no words of the server's. */
  forbidden?: string;
  /** Shown for a 404 that carries no words of the server's. */
  notFound?: string;
}

/**
 * POST JSON as the account on screen, with its Firebase ID token and without
 * the session cookie: for a decision bound to exactly that account, which
 * neither the cookie nor a personal access token may make. The consent page
 * and GitHub sync's ops both send theirs through here (SPEC §19, §27).
 *
 * A 401 always reads as an expired sign-in. Otherwise the server's words are
 * shown as they are; a bare 403 or 404, which says nothing about what exists,
 * takes the caller's.
 */
export async function postWithIdToken<T>(
  path: string,
  body: unknown,
  idToken: string,
  opts: IdTokenOptions = {},
): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
    // Never the cookie: the token is the only credential such a decision may carry.
    credentials: "omit",
  });
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401) throw new ApiError(SIGN_IN_AGAIN, 401);
  let message = "";
  let names: string[] | undefined;
  let reason: string | undefined;
  let folders: { id: string; name: string; why: string }[] | undefined;
  try {
    const body = (await res.json()) as { error?: unknown; names?: unknown; reason?: unknown; folders?: unknown };
    if (typeof body.reason === "string" && body.reason !== "") reason = body.reason;
    if (typeof body.error === "string") message = body.error;
    if (Array.isArray(body.names) && body.names.every((n) => typeof n === "string")) names = body.names as string[];
    if (Array.isArray(body.folders)) {
      const held = (body.folders as unknown[]).filter(
        (f): f is { id: string; name: string; why: string } =>
          typeof f === "object" && f !== null && typeof (f as { id?: unknown }).id === "string" && typeof (f as { name?: unknown }).name === "string" && typeof (f as { why?: unknown }).why === "string",
      );
      if (held.length > 0) folders = held;
    }
  } catch {
    /* keep the fallback below */
  }
  const bare = res.status === 403 ? opts.forbidden : res.status === 404 ? opts.notFound : undefined;
  throw new ApiError(message || bare || `That didn't work (${res.status}).`, res.status, names, reason, folders);
}

/** The JSON of a success, or the error a person can act on. */
async function reply<T>(res: Response, opts: ApiOptions): Promise<T> {
  if (res.ok) return (await res.json()) as T;

  if (res.status === 401) {
    throw new ApiError("Your session expired — sign in again.", 401);
  }
  if (res.status === 403) {
    const generic = opts.forbidden ?? "You do not have access to do that.";
    const said = opts.speaks ? await messageFrom(res, "") : "";
    throw new ApiError(said ? asSentence(said) : generic, 403);
  }
  if (res.status === 409) {
    const detail = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new ConflictError(
      typeof detail.error === "string" ? detail.error : "That conflicts with a change somebody else made.",
      detail,
    );
  }
  throw new ApiError(
    await messageFrom(res, opts.fallback ?? `That did not work (${res.status}).`),
    res.status,
  );
}
