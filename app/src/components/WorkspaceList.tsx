// SPDX-License-Identifier: Apache-2.0
// The workspace's list layout: one row per folder or document, and the switch between it and the grid (SPEC §13).

import { useCallback, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Icon } from "./Icon";
import { Menu, type MenuEntry } from "./Menu";
import { ExpiryChip } from "./ExpiryChip";
import { UpdatedLine } from "./UpdatedLine";
import { ViaBadge } from "./ViaBadge";
import { formatRelative, formatTimestamp } from "../firestore";
import { useFileDrop } from "../hooks/useFileDrop";
import { coverUrl } from "../thumbs";
import { viaOf } from "../provenance";
import { liveReach } from "../visibility";
import { currentSummary, type SortKey } from "../workspace/tree";
import { kindOf, SPACE } from "../workspace/spaces";
import type { Layout } from "../workspace/prefs";
import type { RecentRow } from "../workspace/recent";
import { givenName, usePeople, usePersonName } from "../people";
import type { DocMeta, FolderMeta } from "../types";
import { SyncChip } from "./SyncChip";
import { shownFileName, type ChipWords } from "../workspace/sync";
import type { Pick } from "../bundleInput";

/** What a row says when the folder a document is filed in is not this account's to open. */
export const UNREADABLE_FOLDER = "A folder you can't open";

/**
 * The level a stranger meets: the record's own, or a folder's above it that
 * has not ended, whichever reaches further (SPEC §17 "A folder's reach"). A
 * private document in a public folder is public, and the card must not say
 * otherwise.
 */
export function VisibilityChip({ own, through }: { own?: DocMeta["visibility"]; through?: "unlisted" | "public" | null }) {
  const mine = own ?? "private";
  const visibility = mine === "public" || through === "public" ? "public" : mine === "unlisted" || through ? "unlisted" : "private";
  if (visibility === "private") return null;
  const inherited = visibility !== mine;
  return (
    <span
      className="chip visibility-chip"
      data-visibility={visibility}
      title={inherited ? "Through a folder it is in" : undefined}
    >
      <Icon name={visibility === "public" ? "globe" : "eye"} size={12} />
      {visibility === "public" ? "Public" : "Link"}
    </span>
  );
}

/**
 * That this is a template or a design system, in a list that holds documents
 * too: Recent, Shared with me and a search (SPEC §26 "Three spaces"). Nothing
 * for a document. On a phone the word is kept for a screen reader and the mark
 * alone is drawn.
 */
/** A copy made from a template that its owner has not published: theirs alone until they do (SPEC §26). */
export function UnpublishedChip({ doc }: { doc: { unpublished?: DocMeta["unpublished"] } }) {
  if (!doc.unpublished) return null;
  return (
    <span className="chip chip-accent unpublished-chip" title="Only you can see it until you publish it">
      Not published yet
    </span>
  );
}

/**
 * Filed in a platform folder: kept by the deployment's superadmins and
 * listed to everyone it opens to, so nobody's to name (SPEC §26).
 */
export function BuiltInChip() {
  return <span className="chip builtin-chip">Built in</span>;
}

export function KindChip({ item }: { item: { kind?: DocMeta["kind"] } }) {
  const space = SPACE[kindOf(item)];
  if (!space.chip) return null;
  return (
    <span className="chip kind-chip" title={space.chip}>
      <Icon name={space.icon} size={12} />
      <span className="kind-chip-label">{space.chip}</span>
    </span>
  );
}

/** Grid or list, for the kind of page being looked at. */
export function LayoutToggle({ layout, onChange }: { layout: Layout; onChange: (next: Layout) => void }) {
  return (
    <div className="pane-toggle layout-toggle" role="group" aria-label="Layout">
      <button type="button" aria-pressed={layout === "grid"} title="Grid" onClick={() => onChange("grid")}>
        <Icon name="grid" size={15} title="Grid" />
      </button>
      <button type="button" aria-pressed={layout === "list"} title="List" onClick={() => onChange("list")}>
        <Icon name="listBullet" size={15} title="List" />
      </button>
    </div>
  );
}

/** The sorts a column header can pick, each in the direction sortDocs gives it. */
const HEADER_SORTS: Partial<Record<SortKey, "ascending" | "descending">> = {
  name: "ascending",
  recent: "descending",
  views: "descending",
};

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  col,
}: {
  label: string;
  sortKey: SortKey;
  sort?: SortKey;
  onSort?: (key: SortKey) => void;
  col: string;
}) {
  const active = sort === sortKey;
  const direction = HEADER_SORTS[sortKey];
  return (
    <span role="columnheader" data-col={col} aria-sort={active ? direction : undefined}>
      {onSort ? (
        <button type="button" className="doc-table-sort" data-active={active || undefined} onClick={() => onSort(sortKey)}>
          {label}
          {active ? <span aria-hidden="true">{direction === "ascending" ? " ↑" : " ↓"}</span> : null}
        </button>
      ) : (
        label
      )}
    </span>
  );
}

/**
 * The list: a table to a screen reader, and a grid of rows to CSS.
 *
 * ARIA roles on plain elements rather than <table>, because on a phone each
 * row is laid out again as two lines, and changing a table element's display
 * drops its semantics in some browsers. The cover is aria-hidden, as it is on
 * a card: the title is the link.
 */
export function DocTable({
  showLocation,
  sort,
  onSort,
  recent = false,
  children,
}: {
  /** True when the rows come from more than one folder, as a search's do. */
  showLocation: boolean;
  sort?: SortKey;
  onSort?: (key: SortKey) => void;
  /** Recent's rows, which say why each is there instead of owner, update and reads. */
  recent?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="doc-table"
      role="table"
      aria-label="Documents"
      data-location={showLocation || undefined}
      data-recent={recent || undefined}
    >
      <div role="rowgroup" className="doc-table-head">
        <div role="row" className="doc-row">
          <span className="doc-row-thumb" aria-hidden="true" />
          {recent ? (
            <span role="columnheader" data-col="name">Name</span>
          ) : (
            <SortHeader label="Name" sortKey="name" sort={sort} onSort={onSort} col="name" />
          )}
          {showLocation ? <span role="columnheader" data-col="location">Folder</span> : null}
          {recent ? (
            <span role="columnheader" data-col="why">Last activity</span>
          ) : (
            <>
              <span role="columnheader" data-col="owner">Owner</span>
              <SortHeader label="Updated" sortKey="recent" sort={sort} onSort={onSort} col="updated" />
              <SortHeader label="Reads" sortKey="views" sort={sort} onSort={onSort} col="reads" />
            </>
          )}
          <span role="columnheader" data-col="actions">
            <span className="visually-hidden">Actions</span>
          </span>
        </div>
      </div>
      <div role="rowgroup">{children}</div>
    </div>
  );
}

function RowMenu({ label, entries }: { label: string; entries: MenuEntry[] }) {
  return (
    <span role="cell" data-col="actions">
      <Menu
        label={`Actions for ${label}`}
        entries={entries}
        trigger={(props) => (
          <button {...props} type="button" className="icon-btn" aria-label="Actions">
            <Icon name="more" size={16} />
          </button>
        )}
      />
    </span>
  );
}

export function DocRow({
  doc,
  through,
  menu,
  onShare,
  showCover,
  location,
  owner,
  reason,
  addedBy,
  showKind = false,
  builtIn = false,
  twinAddress = null,
  sync = null,
}: {
  doc: DocMeta;
  /** Where it stands with GitHub, worked out by the page from records it already holds; none for an item with no marker. */
  sync?: ChipWords | null;
  through: "unlisted" | "public" | null;
  menu: MenuEntry[];
  onShare?: () => void;
  showCover: boolean;
  /** Its folder in words, when the list shows where each row is filed. */
  location?: string;
  /** "You", or the owner's short name; the address is the cell's tooltip. */
  owner: string;
  /** On Recent: why it is there, in place of owner, update and reads. */
  reason?: ReactNode;
  /**
   * In a folder: who filed it there besides its home (ADR 0055). Beside, never
   * in place of, owner, update and reads, so the row keeps every column: under
   * the owner, or under the update where the owner's column is not shown.
   */
  addedBy?: ReactNode;
  /** True in a list that mixes documents, templates and design systems. */
  showKind?: boolean;
  /** Filed in a platform folder (SPEC §26). */
  builtIn?: boolean;
  /** Another row in the list has its title, and its fork mark does not tell them apart: its address does (SPEC §13). */
  twinAddress?: string | null;
}) {
  const cover = showCover ? coverUrl(doc.docId, doc.thumb) : null;
  const s = currentSummary(doc);
  const updated = <UpdatedLine words={s.words} at={s.at} via={viaOf(s.latest)} channel={s.latest?.channel} />;
  const views = doc.stats?.views ?? 0;
  const fileName = shownFileName(doc);
  return (
    <div role="row" className="doc-row">
      <Link to={`/d/${doc.docId}`} className="doc-row-thumb" tabIndex={-1} aria-hidden="true">
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : <Icon name={SPACE[kindOf(doc)].icon} size={16} />}
      </Link>
      <span role="cell" data-col="name" className="doc-row-name">
        <Link to={`/d/${doc.docId}`} className="doc-row-title">
          {doc.title}
        </Link>
        {fileName ? <span className="doc-file-name mono" title={fileName}>{fileName}</span> : null}
        {twinAddress ? <span className="doc-twin-id mono">{twinAddress}</span> : null}
        {builtIn ? <BuiltInChip /> : null}
        <VisibilityChip own={doc.visibility} through={through} />
        {showKind ? <KindChip item={doc} /> : null}
        <UnpublishedChip doc={doc} />
        {doc.forked ? (
          <span className="chip" title="Forked from another document">
            <Icon name="fork" size={12} />
            Fork
          </span>
        ) : null}
        <ExpiryChip expiresAt={doc.expiresAt} onOpen={onShare} level={doc.visibility ?? "private"} />
        {sync ? <SyncChip words={sync} /> : null}
      </span>
      {location !== undefined ? <span role="cell" data-col="location" title={location}>{location}</span> : null}
      {reason !== undefined ? (
        <span role="cell" data-col="why">{reason}</span>
      ) : (
        <>
          <span role="cell" data-col="owner" title={builtIn ? undefined : doc.ownerEmail}>
            {addedBy ? (
              <>
                <span>{owner}</span>
                {addedBy}
              </>
            ) : (
              owner
            )}
          </span>
          <span role="cell" data-col="updated">
            {updated}
            {addedBy}
          </span>
          <span role="cell" data-col="reads" className="numeric" title={`Read ${views === 1 ? "once" : `${views} times`} by people`}>
            {views}
          </span>
        </>
      )}
      {/* A phone has room for one line under the title. It holds what the
          columns hold, so only one of the two is ever displayed, and a
          hidden one is hidden from a screen reader too. */}
      <span role="cell" data-col="summary">
        {location !== undefined ? <span className="doc-card-stat">{location}</span> : null}
        {reason ?? updated}
        {addedBy}
      </span>
      <RowMenu label={doc.title} entries={menu} />
    </div>
  );
}

/** A folder you can drop files onto, as its card is: its own component because a hook cannot live in a loop. */
export function FolderRow({
  folder,
  menu,
  onFiles,
  onShare,
  location,
  owner,
  builtIn = false,
  droppable = true,
  sync = [],
  onAttention,
}: {
  folder: FolderMeta;
  /** Its state and what needs attention beneath it, from the records the page holds. */
  sync?: ChipWords[];
  /** What its "needs attention" chip opens, for whoever may manage its sync: its GitHub window. */
  onAttention?: (() => void) | null;
  menu: MenuEntry[];
  onFiles: (picks: Promise<Pick[]>, folderId: string) => void;
  onShare?: () => void;
  location?: string;
  owner: string;
  /** A platform folder (SPEC §26), whose people are not the reader's to count. */
  builtIn?: boolean;
  /** False where this account may not file anything. */
  droppable?: boolean;
}) {
  const drop = useFileDrop(
    useCallback((_files: File[], picks: Promise<Pick[]>) => onFiles(picks, folder.folderId), [onFiles, folder.folderId]),
    droppable,
  );
  const people = builtIn ? "" : `${folder.members.length} ${folder.members.length === 1 ? "person" : "people"}`;
  return (
    <div role="row" className="doc-row" data-kind="folder" data-drop-over={drop.over || undefined} {...drop.handlers}>
      <span className="doc-row-thumb" aria-hidden="true">
        <Icon name="folder" size={16} />
      </span>
      <span role="cell" data-col="name" className="doc-row-name">
        <Link to={`/folder/${folder.folderId}`} className="doc-row-title">
          {folder.name}
        </Link>
        {builtIn ? <BuiltInChip /> : null}
        <VisibilityChip own={folder.visibility} through={liveReach(folder)} />
        {folder.visibility && folder.visibility !== "private" ? (
          <ExpiryChip expiresAt={folder.expiresAt ?? null} onOpen={onShare} of="folder" />
        ) : null}
        {sync.map((words) => (
          <SyncChip key={words.kind} words={words} onOpen={words.kind === "attention" ? onAttention : null} />
        ))}
      </span>
      {location !== undefined ? <span role="cell" data-col="location" title={location}>{location}</span> : null}
      <span role="cell" data-col="owner" title={builtIn ? undefined : folder.ownerEmail}>{owner}</span>
      <span role="cell" data-col="people" aria-colspan={2}>{people}</span>
      <span role="cell" data-col="summary">{people}</span>
      <RowMenu label={folder.name} entries={menu} />
    </div>
  );
}

/**
 * Why a document is on Recent: your read, or its new version and who made it,
 * marked when that version came after your read and was not yours.
 */
/**
 * A document somebody filed in this folder besides where its owner keeps it,
 * and who: a name they gave, "you", or, with neither known, somebody (ADR 0055).
 */
export function AddedBy({ byUid, myUid }: { byUid: string; myUid: string | null }) {
  usePeople(byUid === myUid ? [] : [{ uid: byUid, email: "" }]);
  const who = byUid === myUid ? "you" : (givenName({ uid: byUid, email: "" }) ?? "someone");
  return (
    <span className="doc-card-stat" data-added-by="">
      Added by {who}
    </span>
  );
}

export function RecentReason({ row, me }: { row: RecentRow; me: string }) {
  const latest = currentSummary(row.doc).latest;
  // Made from a template and not published: "new version" would be the template's copy.
  if (row.unpublished) {
    return (
      <span className="doc-card-stat" title={formatTimestamp(row.updatedAt)}>
        Made {formatRelative(row.at)}
      </span>
    );
  }
  // The summary keeps an address alone: a name learned for it this session, else the address's.
  const named = usePersonName({ email: latest?.byEmail ?? "" });
  const by = latest?.byEmail ? (latest.byEmail === me ? "you" : named) : null;
  const via = viaOf(latest);
  return (
    <>
      {row.why === "read" ? (
        <span className="doc-card-stat" title={formatTimestamp(row.readAt)}>
          You read it {formatRelative(row.readAt)}
        </span>
      ) : (
        <span className="doc-card-stat" title={formatTimestamp(row.updatedAt)}>
          New version {formatRelative(row.updatedAt)}
          {by ? ` by ${by}` : ""}
        </span>
      )}
      {row.why !== "read" ? (
        <ViaBadge via={via} channel={latest?.channel} title={`Published through ${via}, not by a person in the browser`} />
      ) : null}
      {row.isNew ? <span className="chip chip-accent recent-new">{row.why === "arrived" ? "New from GitHub" : "New since you read it"}</span> : null}
    </>
  );
}
