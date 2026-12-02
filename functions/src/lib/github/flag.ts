// SPDX-License-Identifier: Apache-2.0
// Whether GitHub sync is on for one caller, and whether this deployment is configured for it: the flag, the registered App and its secrets (SPEC §27).

import {
  GITHUB_APP_PRIVATE_KEY,
  GITHUB_CLIENT_SECRET,
  GITHUB_WEBHOOK_SECRET,
  githubAppId,
  githubAppSlug,
  githubClientId,
  githubSync,
} from "../../config";
import { isSuperadmin } from "../platform";

/** Has this deployment registered its App: its id, client id and slug all deployed. */
function appRegistered(): boolean {
  return githubAppId() !== "" && githubClientId() !== "" && githubAppSlug() !== "";
}

/**
 * May this caller use GitHub sync? `off` is nobody, `superadmins` is the
 * deployment's superadmins, `everyone` is any signed-in caller. A caller with
 * no address is never allowed. And nobody is while the deployment has no App
 * to connect with: only a caller the flag allows can tell that apart from the
 * flag being off, so the answer reveals registration to nobody else.
 */
export function githubAllowed(emailLower: string | null | undefined): boolean {
  if (typeof emailLower !== "string" || emailLower === "") return false;
  const mode = githubSync();
  const permitted = mode === "everyone" || (mode === "superadmins" && isSuperadmin(emailLower));
  return permitted && appRegistered();
}

/** A secret's value, trimmed. A single space, which setup stores before the real value, reads as blank. */
export function secretValue(secret: { value(): string }): string {
  try {
    return (secret.value() || "").trim();
  } catch {
    return "";
  }
}

/**
 * Can this deployment act on GitHub at all: the flag is not `off`, the App is
 * registered, and all three secrets hold a value. Only `github` binds all
 * three, so only it asks; the triggers keep checking the flag alone.
 */
export function githubConfigured(): boolean {
  return (
    githubSync() !== "off" &&
    appRegistered() &&
    [GITHUB_APP_PRIVATE_KEY, GITHUB_WEBHOOK_SECRET, GITHUB_CLIENT_SECRET].every((s) => secretValue(s) !== "")
  );
}
