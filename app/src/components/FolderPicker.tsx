// SPDX-License-Identifier: Apache-2.0
// Choose a folder within one space, or make one there: the move dialog's list, and where a new document from a template goes (SPEC §13, §26).

import { useEffect, useMemo, useRef, useState } from "react";
import { sentence } from "../designs";
import { createFolder } from "../folders";
import { isDocEditor } from "../roles";
import { buildTree, flattenTree, pathToFolder, validMoveTargets } from "../workspace/tree";
import { kindOf, SPACE, type Kind } from "../workspace/spaces";
import { Icon } from "./Icon";
import type { FolderMeta } from "../types";

/** A folder just made here, as `createFolder` answered, before the folder list holds it. */
export interface MadeFolder {
  folderId: string;
  name: string;
  parentId: string | null;
}

/**
 * The folders, with those just made added until the subscription delivers
 * them. One made inside another is drawn as its parent passes things down,
 * members and reach, as the server's cascade will make it; one made at the
 * root is its maker's alone. Once the real one arrives it is used instead.
 */
export function withMade(folders: readonly FolderMeta[], made: readonly MadeFolder[], space: Kind, me: string): FolderMeta[] {
  const out = [...folders];
  for (const m of made) {
    if (out.some((f) => f.folderId === m.folderId)) continue;
    const parent = m.parentId ? out.find((f) => f.folderId === m.parentId) : undefined;
    const base: FolderMeta = parent
      ? { ...parent, ancestors: [...parent.ancestors, parent.folderId], depth: parent.depth + 1 }
      : ({
          slug: "",
          ownerUid: null,
          viewers: [],
          editors: [],
          members: [me],
          editorMembers: [me],
          ancestors: [],
          depth: 0,
          ...(space === "document" ? {} : { kind: space }),
        } as unknown as FolderMeta);
    out.push({
      ...base,
      folderId: m.folderId,
      name: m.name,
      parentId: parent ? parent.folderId : null,
      ownerEmail: me,
      // Its own level, link, design and Trash mark are none yet; what its parent passes down stays.
      visibility: undefined,
      linkToken: undefined,
      expiresAt: undefined,
      design: null,
      trashed: null,
      platform: undefined,
    });
  }
  return out;
}

/**
 * Only the space's own folders are offered, and for a folder being moved,
 * never itself or anything beneath it. The server refuses both too, and that
 * check is the real one, but offering the option and then rejecting it
 * teaches people the interface is unreliable.
 *
 * The tree opens only on the way to the folder chosen, and that folder, so
 * where the item is now shows at once and the rest stays closed: a folder
 * with others inside has a twisty beside it, before it in the Tab order,
 * which opens and closes it, as ArrowRight and ArrowLeft do on the folder.
 * The twisty sits beside the option, never inside it, so the option's name
 * is the folder's alone. Choosing a folder, or making one, opens its way.
 *
 * With `allowCreate`, a New folder row follows the list, next in the Tab
 * order: a name, then Create or Enter. The folder is made inside the one
 * chosen, or at the space's root, and chosen at once, with what was made
 * handed to `onChange` so the caller can name it before the list holds it
 * (`withMade`). A refusal is said there, in the server's words; Escape puts
 * the row back without closing the dialog around it.
 */
export function FolderPicker({
  space,
  folders,
  value,
  onChange,
  moving,
  label = "Destination",
  allowCreate = false,
  editableBy,
  rootLabel,
}: {
  space: Kind;
  folders: readonly FolderMeta[];
  value: string | null;
  onChange: (folderId: string | null, made?: MadeFolder) => void;
  /** The folder being moved, when it is one. */
  moving?: string;
  label?: string;
  allowCreate?: boolean;
  /**
   * Only folders this address can edit, which are the only ones anything can
   * be put in: offering one that can only be read, and refusing it after, is
   * the unreliability this picker exists to avoid. A folder above one of them
   * is still drawn, greyed, so the tree keeps its shape.
   */
  editableBy?: string;
  /** What the root row says, when it is not the space's own name. */
  rootLabel?: string;
}) {
  const own = useMemo(() => folders.filter((f) => kindOf(f) === space), [folders, space]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(pathToFolder(value, own)));
  // The way to the folder chosen opens whenever the choice moves, one just made included; what was opened stays open.
  useEffect(() => {
    const way = pathToFolder(value, own);
    if (way.length === 0) return;
    setExpanded((prev) => (way.every((id) => prev.has(id)) ? prev : new Set([...prev, ...way])));
  }, [value, own]);
  const toggle = (id: string, open: boolean) =>
    setExpanded((prev) => {
      if (prev.has(id) === open) return prev;
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });

  const candidates = useMemo(() => {
    const movable = moving ? validMoveTargets(moving, own) : own;
    const allowed = editableBy === undefined ? movable : movable.filter((f) => isDocEditor(f, editableBy));
    const allowedIds = new Set(allowed.map((f) => f.folderId));
    // Drawn: every allowed folder and the folders above it, those greyed.
    const drawn = new Set(allowedIds);
    if (editableBy !== undefined) for (const f of allowed) for (const above of f.ancestors) drawn.add(above);
    return flattenTree(buildTree(own), expanded)
      .filter((node) => drawn.has(node.folder.folderId))
      .map((node) => ({
        ...node,
        usable: allowedIds.has(node.folder.folderId),
        // Only folders it would draw: one being moved, or one nothing can go in with nothing below that can, is no reason to open.
        opens: node.children.some((c) => drawn.has(c.folder.folderId)),
      }));
  }, [moving, own, editableBy, expanded]);
  const listRef = useRef<HTMLUListElement | null>(null);
  const focusFolder = (id: string) =>
    [...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])].find((b) => b.dataset.folder === id)?.focus();

  return (
    <>
      <ul ref={listRef} className="folder-tree folder-pick" role="listbox" aria-label={label}>
        <li>
          <button
            type="button"
            className="folder-link"
            role="option"
            aria-selected={value === null}
            aria-current={value === null ? "page" : undefined}
            onClick={() => onChange(null)}
          >
            {rootLabel ?? `${SPACE[space].name} (no folder)`}
          </button>
        </li>
        {candidates.map((node) => {
          const id = node.folder.folderId;
          const open = expanded.has(id);
          const depth = { ["--folder-depth" as string]: node.depth };
          return (
            <li key={id} className="folder-item" style={depth}>
              {node.opens ? (
                <button
                  type="button"
                  className="folder-pick-twisty"
                  aria-expanded={open}
                  aria-label={`${open ? "Collapse" : "Expand"} ${node.folder.name}`}
                  onClick={() => toggle(id, !open)}
                >
                  <span className="folder-twisty" data-open={open}>
                    <Icon name="chevron" size={13} />
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                className="folder-link"
                role="option"
                data-folder={id}
                aria-selected={value === id}
                aria-current={value === id ? "page" : undefined}
                aria-disabled={node.usable ? undefined : true}
                disabled={!node.usable}
                title={node.usable ? undefined : "You can't put anything in this folder: you can only read it."}
                style={depth}
                onClick={() => onChange(id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" && node.opens && !open) toggle(id, true);
                  else if (e.key === "ArrowLeft" && open) toggle(id, false);
                  // Already closed, or nothing inside: to the folder it is in, as a tree does.
                  else if (e.key === "ArrowLeft" && node.folder.parentId) focusFolder(node.folder.parentId);
                  else return;
                  e.preventDefault();
                }}
              >
                <span className="folder-name">{node.folder.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {allowCreate ? <NewFolder space={space} parentId={value} onMade={(made) => onChange(made.folderId, made)} /> : null}
    </>
  );
}

/** The New folder row: a button until it is pressed, then a name and Create. */
function NewFolder({ space, parentId, onMade }: { space: Kind; parentId: string | null; onMade: (made: MadeFolder) => void }) {
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const openRef = useRef<HTMLButtonElement | null>(null);
  const refocus = useRef(false);
  // Cancelled from the keyboard: the focus goes back to the row it came from, not to the page.
  useEffect(() => {
    if (name !== null || !refocus.current) return;
    refocus.current = false;
    openRef.current?.focus();
  }, [name]);

  const cancel = () => {
    refocus.current = true;
    setName(null);
    setRefused(null);
  };

  const create = async () => {
    const wanted = name?.trim() ?? "";
    if (!wanted || busy) return;
    setBusy(true);
    setRefused(null);
    try {
      const made = await createFolder(wanted, parentId, SPACE[space].param);
      setName(null);
      onMade({ folderId: made.folderId, name: made.name || wanted, parentId });
    } catch (err) {
      setRefused(sentence(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  };

  if (name === null) {
    return (
      <button ref={openRef} type="button" className="folder-link folder-new" onClick={() => setName("")}>
        <Icon name="plus" size={14} />
        <span className="folder-name">New folder</span>
      </button>
    );
  }
  return (
    // A group, not a form: the picker sits inside dialogs that are forms (Fork), and a
    // form inside a form submits both, so Enter here would fork before the folder exists.
    <div className="folder-new-form" role="group" aria-label="New folder">
      <div className="field-row">
        <input
          className="input"
          aria-label="New folder name"
          placeholder="Folder name"
          value={name}
          autoFocus
          disabled={busy}
          aria-invalid={refused ? true : undefined}
          aria-describedby={refused ? "folder-new-refused" : undefined}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              // The row's own Enter: it makes the folder, and submits nothing around it.
              e.preventDefault();
              e.stopPropagation();
              void create();
              return;
            }
            if (e.key !== "Escape") return;
            // The row's own Escape: the dialog around it stays open.
            e.preventDefault();
            e.stopPropagation();
            cancel();
          }}
        />
        <button type="button" className="btn btn-sm" disabled={busy || !name.trim()} aria-busy={busy} onClick={() => void create()}>
          Create
        </button>
      </div>
      {refused ? (
        <p className="field-error" id="folder-new-refused" role="alert">
          {refused}
        </p>
      ) : null}
    </div>
  );
}
