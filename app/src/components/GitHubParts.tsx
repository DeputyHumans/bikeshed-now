// SPDX-License-Identifier: Apache-2.0
// What the connect flow and the manage view of a GitHub connection share beyond words: an error's text, a banner for it, and a root's live state (SPEC §27).

import type { ReactNode } from "react";

import { syncRootOf } from "../github";
import type { FolderMeta, SyncState } from "../types";

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A root's live state, from its marker, where the person's list holds it. */
export function liveState(folder: FolderMeta | undefined): { state: SyncState; reason?: string } | null {
  const marker = syncRootOf(folder);
  return marker?.state ? { state: marker.state, ...(marker.reason ? { reason: marker.reason } : {}) } : null;
}


export function ErrorBanner({ children, names = [] }: { children: ReactNode; names?: string[] }) {
  return (
    <div className="banner banner-error" role="alert">
      {names.length > 0 ? <p>{children}</p> : children}
      {names.length > 0 ? (
        <ul>
          {names.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
