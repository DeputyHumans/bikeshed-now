// SPDX-License-Identifier: Apache-2.0
// GitHub's website address for the links a synced item shows, asked only once something on screen is synced (SPEC §27).

import { useEffect, useState } from "react";
import { githubAvailability } from "../github";

/**
 * The server's name for GitHub's website, or null until it has answered yes to
 * `wanted`. Nothing is asked while `wanted` is false, so a workspace with
 * nothing synced makes no request, and a server that says no gives no link.
 */
export function useGitHubWeb(wanted: boolean, emailLower: string): string | null {
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || !emailLower) return;
    let live = true;
    void githubAvailability(emailLower).then((answer) => {
      if (live) setWeb(answer.available ? answer.web : null);
    });
    return () => {
      live = false;
    };
  }, [wanted, emailLower]);
  return wanted ? web : null;
}
