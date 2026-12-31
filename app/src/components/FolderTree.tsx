// SPDX-License-Identifier: Apache-2.0
// The folder rail: Recent, Shared with me and Teams, each space's root and folders, the Trash (SPEC §13, §26).

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon, type IconName } from "./Icon";
import { buildTree, flattenTree, pathToFolder, type TreeNode } from "../workspace/tree";
import { KINDS, kindOf, SPACE, type Kind, type SpaceView } from "../workspace/spaces";
import type { FolderMeta } from "../types";

/** Which page of the workspace is open, so the rail marks it and nothing else. */
export type WorkspacePage = "recent" | "shared" | "teams" | SpaceView | "trash" | "folder";

/** A rail entry that is a page rather than a folder. */
function PageLink({ to, icon, label, current }: { to: string; icon: IconName; label: string; current: boolean }) {
  const navigate = useNavigate();
  return (
    <li className="folder-item">
      <button
        type="button"
        className="folder-link"
        aria-current={current ? "page" : undefined}
        onClick={() => navigate(to)}
      >
        <span className="folder-twisty" />
        <Icon name={icon} size={15} />
        <span className="folder-name">{label}</span>
      </button>
    </li>
  );
}

export function FolderTree({
  folders,
  currentFolderId,
  drawerOpen,
  page,
}: {
  folders: FolderMeta[];
  currentFolderId: string | null;
  drawerOpen?: boolean;
  page: WorkspacePage;
}) {
  const navigate = useNavigate();
  // One tree per space, each from its own folders alone: a folder's parent is
  // always of its kind, so none is cut loose by the split (SPEC §26).
  const trees = useMemo(() => {
    const out = {} as Record<Kind, TreeNode[]>;
    for (const kind of KINDS) out[kind] = buildTree(folders.filter((f) => kindOf(f) === kind));
    return out;
  }, [folders]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  /**
   * Auto-expand to the current folder.
   *
   * Uses the stored `ancestors` array rather than walking parents, so it is
   * correct even when an intermediate folder is not in this user's own list —
   * which happens whenever somebody is granted a nested folder without its
   * parent.
   */
  useEffect(() => {
    if (!currentFolderId) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const id of pathToFolder(currentFolderId, folders)) next.add(id);
      return next;
    });
  }, [currentFolderId, folders]);

  const folderRow = (node: TreeNode) => {
    const id = node.folder.folderId;
    const hasChildren = node.children.length > 0;
    const isOpen = expanded.has(id);
    return (
      <li key={id} className="folder-item">
        <button
          type="button"
          className="folder-link"
          aria-current={page === "folder" && currentFolderId === id ? "page" : undefined}
          // A space's folders sit a level below its root, as in the explorer:
          // level with it, Built in read as a fourth root (SPEC §26).
          style={{ ["--folder-depth" as string]: node.depth + 1 }}
          onClick={() => navigate(`/folder/${id}`)}
        >
          <span
            className="folder-twisty"
            data-open={isOpen}
            role={hasChildren ? "button" : undefined}
            aria-label={hasChildren ? (isOpen ? "Collapse" : "Expand") : undefined}
            onClick={(e) => {
              if (!hasChildren) return;
              // The twisty toggles; the row navigates. Without stopping
              // propagation, expanding a folder would also open it.
              e.stopPropagation();
              setExpanded((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              });
            }}
          >
            {hasChildren ? <Icon name="chevron" size={13} /> : null}
          </span>
          <Icon name="folder" size={15} />
          <span className="folder-name">{node.folder.name}</span>
        </button>
      </li>
    );
  };

  return (
    <nav
      className="folder-rail"
      aria-label="Folders"
      data-drawer={drawerOpen ? "open" : undefined}
    >
      {/* Ways through everything at once, apart from the trees: neither is a
          folder, and under a space they would read as if they were. */}
      <ul className="folder-tree folder-tree-head">
        <PageLink to="/" icon="clock" label="Recent" current={page === "recent"} />
        <PageLink to="/shared" icon="share" label="Shared with me" current={page === "shared"} />
        <PageLink to="/teams" icon="team" label="Teams" current={page === "teams"} />
      </ul>
      {/* Each space, its root and then its own folders (SPEC §26 "Three spaces"). */}
      {KINDS.map((kind) => {
        const space = SPACE[kind];
        return (
          <ul key={kind} className="folder-tree folder-tree-space" aria-label={space.name}>
            <PageLink to={space.root} icon={space.icon} label={space.name} current={page === space.view} />
            {flattenTree(trees[kind], expanded).map(folderRow)}
          </ul>
        );
      })}
      {/* At the foot, apart from the folders: it is where things go, not one of them (SPEC §4). */}
      <ul className="folder-tree folder-tree-foot">
        <PageLink to="/trash" icon="trash" label="Trash" current={page === "trash"} />
      </ul>
    </nav>
  );
}
