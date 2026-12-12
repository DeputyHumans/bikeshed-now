// SPDX-License-Identifier: Apache-2.0
// GitHub's website address for the links a synced item shows, asked only once something on screen is synced (SPEC §27).

import { useEffect, useState } from "react";
import { githubAvailability } from "../github";

/**
 * The server's name for GitHub's website, or null until it has answered.
 * Nothing is asked while `wanted` is false, so a workspace with nothing
 * synced makes no request. Whatever `available` says, the address is kept:
 * the flag gates connecting, not disclosure, so a reader it leaves out sees
 * a synced item's links to GitHub as anybody does, by its marker alone, as
 * its chips and banner are drawn. The server always sends its address, and an
 * answer that isn't one, or no answer, reads as GitHub's own site
 * (`githubAvailability`).
 */
export function useGitHubWeb(wanted: boolean, emailLower: string): string | null {
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || !emailLower) return;
    let live = true;
    void githubAvailability(emailLower).then((answer) => {
      if (live) setWeb(answer.web);
    });
    return () => {
      live = false;
    };
  }, [wanted, emailLower]);
  return wanted ? web : null;
}
