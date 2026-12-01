// SPDX-License-Identifier: Apache-2.0
// Where you are in the folder tree (SPEC §13).

import { Fragment } from "react";
import { Link } from "react-router-dom";
import { breadcrumbFor } from "../workspace/tree";
import { SPACE, type Kind } from "../workspace/spaces";
import type { FolderMeta } from "../types";

/**
 * One trail, two places.
 *
 * In the workspace the last FOLDER is where you are, so it is not a link. In
 * the viewer the DOCUMENT is where you are, so every folder above it is — which
 * is the whole point of putting the trail there: a reader who followed a link
 * into a document had no route to the folder holding it, or to the workspace,
 * short of the browser's back button.
 *
 * `current` is what makes that one component rather than two. The alternative
 * was a second trail renderer in the viewer, which is how two breadcrumbs end
 * up disagreeing about what a separator looks like.
 */
export function Breadcrumb({
  folderId,
  folders,
  current,
  kind = "document",
  rootTo = SPACE[kind].root,
  onRename,
}: {
  folderId: string | null;
  folders: FolderMeta[];
  /** The leaf, when it is not a folder. Every folder then becomes a link. */
  current?: string;
  /** The space the trail starts in, which names its first crumb (SPEC §26). */
  kind?: Kind;
  /**
   * Where the space's crumb goes. Signed out there is no workspace to go to,
   * and a reader of a public document is sent to the landing page, not to sign up.
   */
  rootTo?: string;
  /** For whoever may rename the document: its name becomes the button that does. */
  onRename?: () => void;
}) {
  const trail = breadcrumbFor(folderId, folders);
  return (
    <nav className="breadcrumb" aria-label={current ? "Document path" : "Folder path"}>
      <Link to={rootTo}>{SPACE[kind].name}</Link>
      {trail.map((folder, i) => (
        <Fragment key={folder.folderId}>
          {/* Marked so a narrow viewport can drop this crumb AND its separator
              as one thing. The separator before `current` is not marked, and is
              what keeps "Documents / this document" reading correctly. */}
          <span className="breadcrumb-sep" data-folder="" aria-hidden="true">
            /
          </span>
          {!current && i === trail.length - 1 ? (
            <span aria-current="page">{folder.name}</span>
          ) : (
            <Link to={`/folder/${folder.folderId}`}>{folder.name}</Link>
          )}
        </Fragment>
      ))}
      {current ? (
        <>
          <span className="breadcrumb-sep" aria-hidden="true">
            /
          </span>
          {onRename ? (
            <button
              type="button"
              className="breadcrumb-current breadcrumb-rename"
              aria-current="page"
              aria-label={`Rename “${current}”`}
              title={current}
              onClick={onRename}
            >
              {current}
            </button>
          ) : (
            <span className="breadcrumb-current" aria-current="page" title={current}>
              {current}
            </span>
          )}
        </>
      ) : null}
    </nav>
  );
}
