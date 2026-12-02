// SPDX-License-Identifier: Apache-2.0
// Whether GitHub sync is on for one caller, from the deployment's flag (SPEC §27).

import { githubSync } from "../../config";
import { isSuperadmin } from "../platform";

/**
 * May this caller use GitHub sync? `off` is nobody, `superadmins` is the
 * deployment's superadmins, `everyone` is any signed-in caller. A caller with
 * no address is never allowed.
 */
export function githubAllowed(emailLower: string | null | undefined): boolean {
  if (typeof emailLower !== "string" || emailLower === "") return false;
  const mode = githubSync();
  if (mode === "everyone") return true;
  return mode === "superadmins" && isSuperadmin(emailLower);
}
