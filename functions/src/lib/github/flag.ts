// SPDX-License-Identifier: Apache-2.0
// Whether GitHub sync is on for one caller, from the deployment's flag and its registered App (SPEC §27).

import { githubAppId, githubAppSlug, githubClientId, githubSync } from "../../config";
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
