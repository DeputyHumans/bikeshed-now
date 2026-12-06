// SPDX-License-Identifier: Apache-2.0
// New folder in the connect flow's folder lists: the choice for each space, the name a new folder takes from its row, and the folder as the list will hold it (SPEC §27).

import type { GitHubRepo } from "../github";
import type { FolderMeta } from "../types";
import { KINDS, SPACE, type Kind } from "../workspace/spaces";

/** What New folder's choices are in a row's folder list: this prefix, then the space's kind. */
export const NEW_FOLDER = "new:";

/** A path as the server keeps it: no spaces around it, no leading or trailing slash. */
export const normalPath = (path: string) => path.trim().replace(/^\/+|\/+$/g, "");

/** A new folder's name: the path's last segment, or the repository's name for the whole repository; null while neither is known. */
export function newFolderName(path: string, repo: GitHubRepo | null): string | null {
  const last = normalPath(path).split("/").filter((s) => s !== "").at(-1);
  return last ?? repo?.fullName.split("/").at(-1) ?? null;
}

/** A folder New folder made, as the person's list will hold it: theirs, private, at its space's root. */
export function madeFolder(made: { folderId: string; name: string }, kind: Kind, me: string): FolderMeta {
  return {
    folderId: made.folderId, name: made.name, slug: "", parentId: null, ownerUid: null, ownerEmail: me,
    viewers: [], editors: [], members: [me], editorMembers: [me], ancestors: [], depth: 0, ...(kind === "document" ? {} : { kind }),
  } as Partial<FolderMeta> as FolderMeta;
}

/** New folder in each space, offered only once the row's path, or the repository, gives the folder a name. */
export function NewFolderOptions({ named }: { named: boolean }) {
  return (
    <>
      {KINDS.map((kind) => (
        <option key={kind} value={`${NEW_FOLDER}${kind}`} disabled={!named}>
          {`New folder in ${SPACE[kind].name}`}
        </option>
      ))}
    </>
  );
}
