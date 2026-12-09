// SPDX-License-Identifier: Apache-2.0
// The explorer's lists: Recent, Shared with me, and Documents, Templates and Design systems, each with its folders and items (SPEC §13 "The explorer", §26).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { CARD_DELAY_MS, EXPLORER_CARD_ID, ExplorerCard } from "./ExplorerCard";
import { Icon, type IconName } from "./Icon";
import { Menu, type MenuEntry } from "./Menu";
import { MoveDialog } from "./MoveDialog";
import { MoreItems } from "./MoreItems";
import { RenameDialog } from "./RenameDialog";
import { SharePanel } from "./SharePanel";
import { useIncremental } from "../hooks/useIncremental";
import { offersRename, shareCapOf } from "../roles";
import { personName } from "../people";
import { visibilityStateOf } from "../visibility";
import { readership } from "../templates";
import { addressOf } from "../address";
import { twinMarks, type TwinMark } from "../workspace/duplicates";
import { renameFileProps } from "../workspace/sync";
import { buildTree, docsAtSpaceRoot, docsInFolder, filterDocs, sortDocs, type TreeNode } from "../workspace/tree";
import { recentRows } from "../workspace/recent";
import { builtInFolders, NO_PLATFORM, withPlatform, type Platform } from "../workspace/platform";
import { KINDS, kindOf, SPACE, type Kind } from "../workspace/spaces";
import type { DocMeta, FolderMeta, TeamMeta } from "../types";

/** What the open sections are keyed by beside folder ids, which Firestore never makes with a colon. */
export const RECENT_SECTION = "section:recent";
export const SHARED_SECTION = "section:shared";
/** Each space's root, which opens and closes as a folder does. */
export const SPACE_SECTION: Record<Kind, string> = {
  document: "section:documents",
  template: "section:templates",
  design: "section:designs",
};

/** Recent and Shared with me draw this many before "Show more": the tree below them is the point. */
export const SECTION_BATCH = 10;

/** How long a card waits for a pointer that left its row to arrive on it. */
const CARD_LINGER_MS = 150;

/** Whether a row's name is cut off where it is drawn: the one case its card is for. */
function cutOff(link: HTMLElement): boolean {
  const name = link.querySelector<HTMLElement>(".folder-name");
  return !!name && name.scrollWidth > name.clientWidth;
}

/** Focus a keyboard gave, as opposed to the focus a click leaves behind. */
function keyboardFocus(el: HTMLElement): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}

interface Hover {
  /** The row's link as it entered or was focused, and the card it may show. */
  reveal: (doc: DocMeta, link: HTMLElement, now: boolean) => void;
  conceal: () => void;
}

function DocLink({
  doc,
  depth,
  current,
  hover,
  twin,
  entries,
  onRename,
}: {
  doc: DocMeta;
  depth: number;
  current: boolean;
  hover: Hover;
  /** Another row in its list has its title: what tells this one apart. */
  twin?: TwinMark;
  /** The row's menu: Share and Move for everyone it is shared with, Rename for its editors (ADR 0055). */
  entries: MenuEntry[];
  /** For whoever may rename it: F2. */
  onRename?: () => void;
}) {
  // No `title`: the card says the whole name where the row cannot, and two
  // tooltips would cover each other.
  return (
    <li className="folder-item explorer-row">
      <Link
        to={`/d/${doc.docId}`}
        className="folder-link explorer-doc"
        aria-current={current ? "page" : undefined}
        style={{ ["--folder-depth" as string]: depth }}
        onPointerEnter={(event) => {
          // A touch has no hover: its tap opens the document.
          if (event.pointerType !== "touch") hover.reveal(doc, event.currentTarget, false);
        }}
        onPointerLeave={hover.conceal}
        onFocus={(event) => {
          if (keyboardFocus(event.currentTarget)) hover.reveal(doc, event.currentTarget, true);
        }}
        onBlur={hover.conceal}
        onKeyDown={(event) => {
          // F2 renames, as it does a file in a file manager.
          if (event.key !== "F2" || !onRename) return;
          event.preventDefault();
          hover.conceal();
          onRename();
        }}
      >
        <span className="folder-twisty" />
        <Icon name={SPACE[kindOf(doc)].icon} size={15} />
        <span className="folder-name">{doc.title}</span>
        {twin?.fork ? (
          <span className="explorer-twin-fork">
            <Icon name="fork" size={12} title="Fork" />
          </span>
        ) : null}
        {twin?.address ? <span className="explorer-twin-id mono">{twin.address}</span> : null}
      </Link>
      {entries.length > 0 ? (
        <span className="explorer-row-menu">
          <Menu
            fixed
            label={`Actions for ${doc.title}`}
            entries={entries}
            trigger={(props) => (
              <button {...props} type="button" className="icon-btn" aria-label={`Actions for ${doc.title}`} aria-haspopup="menu">
                <Icon name="more" size={14} />
              </button>
            )}
          />
        </span>
      ) : null}
    </li>
  );
}

function Disclosure({
  label,
  icon,
  open,
  onToggle,
  depth = 0,
}: {
  label: string;
  icon: IconName;
  open: boolean;
  onToggle: () => void;
  depth?: number;
}) {
  return (
    <button
      type="button"
      className="folder-link"
      aria-expanded={open}
      style={{ ["--folder-depth" as string]: depth }}
      onClick={onToggle}
    >
      <span className="folder-twisty" data-open={open}>
        <Icon name="chevron" size={13} />
      </span>
      <Icon name={icon} size={15} />
      <span className="folder-name">{label}</span>
    </button>
  );
}

export function ExplorerPanel({
  id,
  docs,
  folders,
  loading,
  reads,
  me,
  currentDocId,
  expanded,
  onToggle,
  query,
  onQuery,
  drawer,
  onClose,
  focusWanted,
  onFocused,
  edge = null,
  platform = NO_PLATFORM,
  myUid = null,
}: {
  id: string;
  /** The account's own, as the workspace's queries return them. */
  docs: DocMeta[];
  folders: FolderMeta[];
  loading: boolean;
  /** Your last read of each document, or null until they are fetched or when they cannot be. */
  reads: ReadonlyMap<string, number> | null;
  me: string;
  currentDocId: string;
  /** Open sections and folders, kept above the panel so switching documents keeps them; each opening starts again from the open document's folder. */
  expanded: ReadonlySet<string>;
  onToggle: (key: string) => void;
  query: string;
  onQuery: (query: string) => void;
  drawer: boolean;
  onClose: () => void;
  /** Somebody opened the panel, as opposed to it opening because it was left open. */
  focusWanted: boolean;
  onFocused: () => void;
  /** What sits on its right edge: the handle that resizes the column, where it is one. */
  edge?: ReactNode;
  /** Built in, drawn under Templates and Design systems beside the account's own (SPEC §26). */
  platform?: Platform;
  /** The signed-in account: which folder this person filed a document in, for Move (ADR 0055). */
  myUid?: string | null;
}) {
  const filter = useRef<HTMLInputElement | null>(null);
  const nav = useRef<HTMLElement | null>(null);
  /** The document whose Rename dialog is open. */
  const [renaming, setRenaming] = useState<DocMeta | null>(null);
  const [sharing, setSharing] = useState<DocMeta | null>(null);
  const [moving, setMoving] = useState<DocMeta | null>(null);
  // A team's name, for Share's rows: read while the dialog is open, from a
  // module the explorer does not otherwise load.
  const [teams, setTeams] = useState<TeamMeta[]>([]);
  useEffect(() => {
    if (!sharing || !me) return;
    let live = true;
    let stop: (() => void) | null = null;
    void import("../firestore").then((m) => {
      if (live) stop = m.listMyTeams(me, setTeams, () => setTeams([]));
    });
    return () => {
      live = false;
      stop?.();
    };
  }, [sharing, me]);

  // One card for the panel, for the row whose name does not fit.
  const [card, setCard] = useState<{ docId: string; doc: DocMeta; link: HTMLElement; rect: DOMRect } | null>(null);
  const shown = useRef(card);
  const timer = useRef<number | null>(null);
  const stopTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const hide = useCallback(() => {
    stopTimer();
    shown.current?.link.removeAttribute("aria-describedby");
    shown.current = null;
    setCard(null);
  }, []);
  const hover = useMemo<Hover>(
    () => ({
      reveal: (doc, link, now) => {
        stopTimer();
        const open = () => {
          timer.current = null;
          if (!link.isConnected || !cutOff(link)) return;
          shown.current?.link.removeAttribute("aria-describedby");
          link.setAttribute("aria-describedby", EXPLORER_CARD_ID);
          const next = { docId: doc.docId, doc, link, rect: link.getBoundingClientRect() };
          shown.current = next;
          setCard(next);
        };
        if (now) open();
        else timer.current = window.setTimeout(open, CARD_DELAY_MS);
      },
      // A moment's grace, so a pointer can cross from the row onto its card.
      conceal: () => {
        stopTimer();
        if (shown.current) timer.current = window.setTimeout(hide, CARD_LINGER_MS);
      },
    }),
    [hide],
  );
  // Gone with whatever moved the row: another document, a filter, a scroll, the panel itself.
  useEffect(() => hide, [hide]);
  useEffect(() => hide(), [currentDocId, query, hide]);
  // Escape dismisses it wherever the focus is, before the drawer hears the key.
  useEffect(() => {
    if (!card) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      hide();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [card, hide]);

  // Everything the trees and the filter reach: the account's own, then Built
  // in, which nobody but a superadmin is a member of (SPEC §26).
  const allDocs = useMemo(() => withPlatform(docs, platform.docs, (d) => d.docId), [docs, platform]);
  const allFolders = useMemo(() => withPlatform(folders, platform.folders, (f) => f.folderId), [folders, platform]);
  const builtIn = useMemo(() => builtInFolders(allFolders, platform), [allFolders, platform]);

  const recent = useMemo(
    () => recentRows(docs, reads, me, Date.now()).map((row) => row.doc),
    [docs, reads, me],
  );
  // What people shared: a superadmin is a member of all that is built in, which nobody shared with them.
  const shared = useMemo(
    () => sortDocs(docs.filter((d) => d.ownerEmail !== me && !(d.folderId && builtIn.has(d.folderId))), "recent"),
    [docs, me, builtIn],
  );
  const results = useMemo(() => (query.trim() ? sortDocs(filterDocs(allDocs, query), "recent") : []), [allDocs, query]);
  // One tree per space, each from its own folders alone: a folder's parent is
  // always of its kind, so none is cut loose by the split (SPEC §26). A
  // document filed in a folder this account cannot open is listed at the top
  // of its space rather than nowhere: it was shared with you, its folder was
  // not (SPEC §13).
  const spaces = useMemo(() => {
    // The one rule the Documents page lists its root by (ADR 0055).
    const atRoot = docsAtSpaceRoot(allDocs, allFolders);
    const out = {} as Record<Kind, { tree: TreeNode[]; loose: DocMeta[] }>;
    for (const kind of KINDS) {
      out[kind] = {
        tree: buildTree(allFolders.filter((f) => kindOf(f) === kind)),
        loose: sortDocs(atRoot.filter((d) => kindOf(d) === kind), "name"),
      };
    }
    return out;
  }, [allDocs, allFolders]);
  // The tree the open item is drawn in, which is the one brought into view.
  const currentKind = kindOf(allDocs.find((d) => d.docId === currentDocId));

  const recentList = useIncremental(recent.length, "recent", { batch: SECTION_BATCH });
  const sharedList = useIncremental(shared.length, "shared", { batch: SECTION_BATCH });
  const resultList = useIncremental(results.length, query);

  useEffect(() => {
    if (!focusWanted) return;
    filter.current?.focus();
    onFocused();
  }, [focusWanted, onFocused]);

  // Where you are, in view, once the lists have landed; not again while you scroll them.
  // In the tree, where its folders are: Recent lists it too, at the top.
  const landed = !loading;
  useEffect(() => {
    if (!landed) return;
    const here =
      nav.current?.querySelector<HTMLElement>('.explorer-tree [aria-current="page"]') ??
      nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    here?.scrollIntoView?.({ block: "nearest" });
  }, [landed, currentDocId]);

  // `among` is the whole list the rows are drawn from, of which `list` may be
  // the part drawn so far: two rows with one title are told apart within it.
  const docRows = (list: readonly DocMeta[], depth: number, among: readonly DocMeta[] = list) => {
    const twins = twinMarks(among);
    return list.map((doc) => {
      const rename = offersRename(doc, me) ? () => setRenaming(doc) : undefined;
      // Where people find what was shared with them, so where they file it
      // and see who has access. What is built in is managed from Built in.
      const member = Boolean(me && (doc.ownerEmail === me || doc.members?.includes(me)));
      const keptHere = member && !(doc.folderId && builtIn.has(doc.folderId));
      const entries: MenuEntry[] = [
        ...(keptHere && !doc.unpublished ? [{ id: "share", label: "Share…", onSelect: () => setSharing(doc) }] : []),
        ...(keptHere ? [{ id: "move", label: doc.ownerEmail === me ? "Move…" : "Add to my folder…", onSelect: () => setMoving(doc) }] : []),
        ...(rename ? [{ id: "rename", label: "Rename…", onSelect: rename }] : []),
      ];
      return (
        <DocLink
          key={doc.docId}
          doc={doc}
          depth={depth}
          current={doc.docId === currentDocId}
          hover={hover}
          twin={twins.get(doc.docId)}
          entries={entries}
          onRename={rename}
        />
      );
    });
  };

  // A space's folders sit a level below its root.
  const folderRows = (nodes: readonly TreeNode[]): React.ReactNode[] =>
    nodes.map((node) => {
      const folderId = node.folder.folderId;
      const open = expanded.has(folderId);
      return (
        <li key={folderId} className="folder-item">
          <Disclosure
            label={node.folder.name}
            icon="folder"
            open={open}
            depth={node.depth + 1}
            onToggle={() => onToggle(folderId)}
          />
          {open ? (
            <ul className="folder-tree">
              {folderRows(node.children)}
              {docRows(sortDocs(docsInFolder(allDocs, folderId), "name"), node.depth + 2)}
            </ul>
          ) : null}
        </li>
      );
    });

  return (
    <nav
      id={id}
      ref={nav}
      className="explorer"
      aria-label="Explorer"
      data-drawer={drawer ? "open" : undefined}
    >
      <div className="explorer-head">
        <input
          ref={filter}
          type="search"
          className="input explorer-filter"
          placeholder="Filter by title"
          aria-label="Filter everything by title"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
        {drawer ? (
          <button type="button" className="btn btn-quiet btn-sm explorer-close" aria-label="Close the explorer" onClick={onClose}>
            <Icon name="close" size={15} />
          </button>
        ) : null}
      </div>

      <div className="explorer-lists" onScroll={hide}>
      {loading ? (
        <p className="caption explorer-note" role="status">Loading…</p>
      ) : query.trim() ? (
        <>
          <ul className="folder-tree">{docRows(results.slice(0, resultList.shown), 0, results)}</ul>
          {results.length === 0 ? <p className="caption explorer-note">Nothing has that in its title.</p> : null}
          <MoreItems list={resultList} />
        </>
      ) : (
        <>
          <ul className="folder-tree folder-tree-head">
            <li className="folder-item">
              <Disclosure label="Recent" icon="clock" open={expanded.has(RECENT_SECTION)} onToggle={() => onToggle(RECENT_SECTION)} />
              {expanded.has(RECENT_SECTION) ? (
                <>
                  <ul className="folder-tree">{docRows(recent.slice(0, recentList.shown), 1, recent)}</ul>
                  {recent.length === 0 ? <p className="caption explorer-note">Nothing read or updated in the last 30 days.</p> : null}
                  <MoreItems list={recentList} />
                </>
              ) : null}
            </li>
            <li className="folder-item">
              <Disclosure label="Shared with me" icon="team" open={expanded.has(SHARED_SECTION)} onToggle={() => onToggle(SHARED_SECTION)} />
              {expanded.has(SHARED_SECTION) ? (
                <>
                  <ul className="folder-tree">{docRows(shared.slice(0, sharedList.shown), 1, shared)}</ul>
                  {shared.length === 0 ? <p className="caption explorer-note">Nobody has shared a document with you yet.</p> : null}
                  <MoreItems list={sharedList} />
                </>
              ) : null}
            </li>
          </ul>
          {/* Each space, its root and then its own folders and items (SPEC §26 "Three spaces"). */}
          {KINDS.map((kind) => {
            const key = SPACE_SECTION[kind];
            const open = expanded.has(key);
            return (
              <ul key={kind} className={kind === currentKind ? "folder-tree explorer-tree" : "folder-tree"} aria-label={SPACE[kind].name}>
                <li className="folder-item">
                  <Disclosure label={SPACE[kind].name} icon={SPACE[kind].icon} open={open} onToggle={() => onToggle(key)} />
                  {open ? (
                    <ul className="folder-tree">
                      {folderRows(spaces[kind].tree)}
                      {docRows(spaces[kind].loose, 1)}
                    </ul>
                  ) : null}
                </li>
              </ul>
            );
          })}
        </>
      )}
      </div>
      {edge}
      {card ? (
        <ExplorerCard
          doc={allDocs.find((d) => d.docId === card.docId) ?? card.doc}
          anchor={card.rect}
          folders={allFolders}
          me={me}
          builtIn={Boolean(card.doc.folderId && builtIn.has(card.doc.folderId))}
          onPointerEnter={stopTimer}
          onPointerLeave={hide}
        />
      ) : null}
      {/* On the page, not in the panel: a drawer is a layer of its own, and
          a dialog inside it would be drawn no higher than the drawer. */}
      {sharing
        ? createPortal(
            <SharePanel
              target={{
                kind: "doc",
                id: sharing.docId,
                address: addressOf(sharing),
                title: sharing.title,
                ownerEmail: sharing.ownerEmail,
                ownerUid: sharing.ownerUid,
                viewers: sharing.viewers,
                editors: sharing.editors,
                suggesters: sharing.suggesters,
                approvers: sharing.approvers,
                members: sharing.members,
                editorMembers: sharing.editorMembers,
                approverMembers: sharing.approverMembers,
                reshare: sharing.reshare,
              }}
              teams={teams}
              isOwner={sharing.ownerEmail === me}
              me={me}
              visibility={visibilityStateOf(sharing)}
              filed={readership(sharing.folderId ? allFolders.find((f) => f.folderId === sharing.folderId) : undefined, me)}
              onClose={() => setSharing(null)}
              onChanged={() => {}}
            />,
            document.body,
          )
        : null}
      {moving
        ? createPortal(
            <MoveDialog
              kind="doc"
              id={moving.docId}
              title={moving.title}
              currentFolderId={
                moving.ownerEmail === me
                  ? (moving.folderId ?? null)
                  : (moving.placements?.find((p) => p.byUid === myUid)?.folderId ?? null)
              }
              space={kindOf(moving)}
              folders={folders}
              filing={moving.ownerEmail !== me}
              ownerName={personName({ uid: moving.ownerUid, email: moving.ownerEmail })}
              doc={moving}
              me={me}
              upTo={moving.ownerEmail === me ? null : ((cap) => (cap === null || cap === "owner" ? null : cap))(shareCapOf(moving, me))}
              onClose={() => setMoving(null)}
              onMoved={() => setMoving(null)}
            />,
            document.body,
          )
        : null}
      {renaming
        ? createPortal(
            <RenameDialog
              docId={renaming.docId}
              title={allDocs.find((d) => d.docId === renaming.docId)?.title ?? renaming.title}
              address={addressOf(allDocs.find((d) => d.docId === renaming.docId) ?? renaming)}
              owner={renaming.ownerEmail === me}
              builtIn={Boolean(renaming.folderId && builtIn.has(renaming.folderId))}
              {...renameFileProps(allDocs.find((d) => d.docId === renaming.docId) ?? renaming, me)}
              onClose={() => setRenaming(null)}
            />,
            document.body,
          )
        : null}
    </nav>
  );
}
