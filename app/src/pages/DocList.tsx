// SPDX-License-Identifier: Apache-2.0
// The workspace: each space's folders and items, and everything you can do to them (SPEC §5, §13, §26).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { useAuth } from "../auth";
import {
  listMyDocs,
  listMyFolders,
  listMyReading,
  listMyTeams,
  watchUser,
} from "../firestore";
import { viaOf } from "../provenance";
import { createFolder, renameItem } from "../folders";
import { moveToTrash } from "../trashActions";
import { forkDoc } from "../forks";
import {
  currentSummary,
  docsAtSpaceRoot,
  docsInFolder,
  filterDocs,
  filterFolders,
  isSortKey,
  locationOf,
  sortDocs,
  type SortKey,
} from "../workspace/tree";
import { givenName, personName, usePeople } from "../people";
import { isLayout, useViewChoice, type Layout, type ViewChoice } from "../workspace/prefs";
import {
  NO_FILTERS,
  RECENT_READS_LIMIT,
  filterRecent,
  isRecentFilters,
  recentRows,
  type RecentFilters,
  type RecentRow,
} from "../workspace/recent";
import { useIsSingleColumn } from "../hooks/useMediaQuery";
import { useFileDrop } from "../hooks/useFileDrop";
import { publishNew } from "../upload";
import { planNew, type Pick } from "../bundleInput";
import { pickSummary } from "../components/FileDropzone";
import { logEvent } from "../analytics";

import { Breadcrumb } from "../components/Breadcrumb";
import { useTeamArrival } from "../components/team/useTeamArrival";
import { FolderTree, type WorkspacePage } from "../components/FolderTree";
import { Icon } from "../components/Icon";
import { UpdatedLine } from "../components/UpdatedLine";
import { Menu, type MenuEntry } from "../components/Menu";
import { MoreMenu } from "../components/MoreMenu";
import { MoveDialog } from "../components/MoveDialog";
import { ExpiryChip } from "../components/ExpiryChip";
import { SyncChip } from "../components/SyncChip";
import { adderOf, docChip, folderChips, itemAudience, notOnGitHub, renameFileProps, rootOf, shownFileName, visibilityWarning, type ChipWords } from "../workspace/sync";
import { SharePanel, type ShareTarget } from "../components/SharePanel";
import {
  BuiltInChip,
  DocRow,
  DocTable,
  FolderRow,
  KindChip,
  LayoutToggle,
  AddedBy,
  RecentReason,
  UNREADABLE_FOLDER,
  UnpublishedChip,
  VisibilityChip,
} from "../components/WorkspaceList";
import { kindOf, kindOfView, SPACE, type Kind, type SpaceView } from "../workspace/spaces";
import { folderVisibilityStateOf, liveReach, visibilityStateOf, type VisibilityState } from "../visibility";
import { SharedFolder } from "./SharedFolder";
import { UploadDialog } from "../components/UploadDialog";
import { UploadVersionDialog, versionUploadMessage } from "../components/UploadVersionDialog";
import { RenameDialog } from "../components/RenameDialog";
import { ForkDialog } from "../components/ForkDialog";
import { twinMarks } from "../workspace/duplicates";
import { addressOf } from "../address";
import { isDocEditor, offersRename, offersVersionUpload, shareCapOf } from "../roles";
import { CardSkeletons, RowSkeletons } from "../components/Spinner";
import { coverUrl } from "../thumbs";
import { useCoverBackfill } from "../hooks/useCoverBackfill";
import { useIncremental } from "../hooks/useIncremental";
import { MoreItems } from "../components/MoreItems";
import { isExpired } from "../expiry";
import { useToast } from "../components/Toast";
import { DEPLOYMENT_MARKING } from "../config";
import { agentHandoff } from "../agent/handoff";
import { handoffEntries } from "../agent/AgentButton";
import { AgentPicker } from "../agent/AgentPicker";
import { useHandoff, type Handoff } from "../agent/send";
import { TemplateGallery } from "../components/TemplateGallery";
import { builtInFolders, usePlatform, withPlatform } from "../workspace/platform";
import { UsePanel, type UseTarget } from "../components/UsePanel";
import { FolderReadme } from "../components/ReadmeFrame";
import { MakeTemplateDialog } from "../components/MakeTemplateDialog";
import { FolderDesignDialog } from "../components/FolderDesignDialog";
import { GitHubDialog, type GitHubStart } from "../components/GitHubDialog";
import { docOnGitHub, folderOnGitHub, githubAvailability, insideSyncedTree, syncRootOf } from "../github";
import { useGitHubWeb } from "../hooks/useGitHubWeb";
import { githubEntries } from "../viewer/githubEntries";
import { catalogueItems, readership, USE_INTENT, type CatalogueItem, type Readership } from "../templates";
import type { DocMeta, FolderMeta, Marking, Role, TeamMeta, UserRecord } from "../types";

/** The kinds of page this one component serves: Recent, Shared with me, each space's root, a folder (SPEC §13, §26). */
export type WorkspaceView = "recent" | SpaceView | "shared" | "folder";

/** Each kind's own remembered layout, and where it starts before anyone chooses. */
const LAYOUT: Record<WorkspaceView, { key: ViewChoice; initial: Layout }> = {
  // Recent and Shared span folders and are about time and people: rows.
  recent: { key: "layout.recent", initial: "list" },
  shared: { key: "layout.shared", initial: "list" },
  // Each space's root and its folders are for browsing, where a cover is recognisable.
  everything: { key: "layout.folders", initial: "grid" },
  templates: { key: "layout.folders", initial: "grid" },
  designs: { key: "layout.folders", initial: "grid" },
  folder: { key: "layout.folders", initial: "grid" },
};

/** Long enough for a cold function; past it, Recent stops waiting for your reads. */
const READS_TIMEOUT_MS = 8_000;

/** Recent's quick filters, in the order they are shown. */
const FILTERS: { key: keyof RecentFilters; label: string; needsReads: boolean }[] = [
  { key: "opened", label: "Opened by me", needsReads: true },
  { key: "shared", label: "Shared with me", needsReads: false },
  { key: "unread", label: "New since I read", needsReads: true },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: "recent", label: "Recently updated" },
  { value: "name", label: "Name" },
  { value: "views", label: "Most read" },
  // Anyone's last read, as the record keeps it: the only per-person reads a
  // reader may see are their own, and Recent is where those are.
  { value: "lastViewed", label: "Last read by anyone" },
];

function DocCard({
  doc,
  through,
  menu,
  onShare,
  showCover,
  location,
  reason,
  addedBy,
  showKind = false,
  builtIn = false,
  twinAddress = null,
  sync = null,
}: {
  doc: DocMeta;
  /** Where it stands with GitHub; none for an item with no marker. */
  sync?: ChipWords | null;
  /** The level its folder's reach gives it, when the folder is one this account can read. */
  through: "unlisted" | "public" | null;
  menu: MenuEntry[];
  /** The owner's way to the date behind the expiry chip; absent for anyone else. */
  onShare?: () => void;
  /** False for an expired document read by anyone but its owner (SPEC §17). */
  showCover: boolean;
  /** Where it is filed, when the cards on screen come from more than one folder. */
  location?: string;
  /** On Recent: why it is there, in place of its last update. */
  reason?: ReactNode;
  /** In a folder: who filed it there besides its home (ADR 0055), after its last update. */
  addedBy?: ReactNode;
  /** True when the cards on screen mix documents, templates and design systems. */
  showKind?: boolean;
  /** Filed in a platform folder (SPEC §26). */
  builtIn?: boolean;
  /** Another card on the page has its title, and its fork mark does not tell them apart: its address does. */
  twinAddress?: string | null;
}) {
  const cover = showCover ? coverUrl(doc.docId, doc.thumb) : null;
  const fileName = shownFileName(doc);
  return (
    <div className="doc-card">
      {/* The same destination as the title, for a pointer. The title is the
          link a keyboard and a screen reader use, so this is neither a tab
          stop nor announced. The image is whatever version an editor last
          captured, which can trail the head until one opens it again. */}
      <Link
        to={`/d/${doc.docId}`}
        className="doc-card-thumb"
        tabIndex={-1}
        aria-hidden="true"
      >
        {cover ? (
          <img src={cover} alt="" loading="lazy" decoding="async" />
        ) : (
          <Icon name={SPACE[kindOf(doc)].icon} size={22} />
        )}
      </Link>
      <div className="doc-card-head">
        <Link to={`/d/${doc.docId}`} className="doc-card-title">
          {doc.title}
        </Link>
        <span className="doc-card-menu">
          <Menu
            label={`Actions for ${doc.title}`}
            entries={menu}
            trigger={(props) => (
              <button {...props} type="button" className="icon-btn" aria-label="Actions">
                <Icon name="more" size={16} />
              </button>
            )}
          />
        </span>
      </div>
      {fileName ? <div className="doc-file-name mono" title={fileName}>{fileName}</div> : null}
      {twinAddress ? <div className="doc-twin-id mono">{twinAddress}</div> : null}
      {location !== undefined ? <div className="doc-card-location">{location}</div> : null}
      <div className="doc-card-meta">
        {builtIn ? <BuiltInChip /> : null}
        <VisibilityChip own={doc.visibility} through={through} />
        {showKind ? <KindChip item={doc} /> : null}
        <UnpublishedChip doc={doc} />
        {/* A fork may carry its original's title, so in a list that holds
            both, this mark is what tells them apart. */}
        {doc.forked ? (
          <span className="chip" title="Forked from another document">
            <Icon name="fork" size={12} />
            Fork
          </span>
        ) : null}
        {/* Shown for every document that has a date, not only the expired
            ones: a workspace is where somebody notices that a document goes
            away next Tuesday, and the only place they would without opening
            it. */}
        <ExpiryChip expiresAt={doc.expiresAt} onOpen={onShare} level={doc.visibility ?? "private"} />
        {sync ? <SyncChip words={sync} /> : null}
        {doc.stats?.views ? (
          <span className="doc-card-stat numeric">
            <Icon name="eye" size={12} /> {doc.stats.views}
          </span>
        ) : null}
        {doc.stats?.apiReads ? (
          <span className="doc-card-stat numeric" title="Automated reads">
            <Icon name="key" size={12} /> {doc.stats.apiReads}
          </span>
        ) : null}
        {doc.stats?.forks ? (
          <span
            className="doc-card-stat numeric"
            title={`Forked ${doc.stats.forks === 1 ? "once" : `${doc.stats.forks} times`}`}
          >
            <Icon name="fork" size={12} /> {doc.stats.forks}
          </span>
        ) : null}
        {reason ?? <CardUpdated doc={doc} />}
        {addedBy}
      </div>
    </div>
  );
}

/** The card's line about its current version, from the record's summary of it. */
function CardUpdated({ doc }: { doc: DocMeta }) {
  const s = currentSummary(doc);
  return <UpdatedLine words={s.words} at={s.at} via={viaOf(s.latest)} channel={s.latest?.channel} />;
}

/**
 * A folder you can drop onto.
 *
 * Its own component because a hook cannot live in a loop, and its own drop zone
 * because dropping a file "somewhere in the workspace" and dropping it "on that
 * folder" are different intentions and should not both mean the former.
 */
function FolderCard({
  folder,
  menu,
  onFiles,
  onShare,
  builtIn = false,
  droppable = true,
  sync = [],
  onAttention,
}: {
  folder: FolderMeta;
  /** Its state and what needs attention beneath it. */
  sync?: ChipWords[];
  /** What its "needs attention" chip opens, for whoever manages its connection: its GitHub window. */
  onAttention?: (() => void) | null;
  menu: MenuEntry[];
  onFiles: (picks: Promise<Pick[]>, folderId: string) => void;
  /** The owner's way to the date behind the chip; absent for anyone else. */
  onShare?: () => void;
  /** A platform folder (SPEC §26), whose people are not the reader's to count. */
  builtIn?: boolean;
  /** False where this account may not file anything. */
  droppable?: boolean;
}) {
  const drop = useFileDrop(
    useCallback((_files: File[], picks: Promise<Pick[]>) => onFiles(picks, folder.folderId), [onFiles, folder.folderId]),
    droppable,
  );
  return (
    <div className="doc-card" data-drop-over={drop.over || undefined} {...drop.handlers}>
      <div className="doc-card-head">
        <Link to={`/folder/${folder.folderId}`} className="doc-card-title">
          <Icon name="folder" size={15} /> {folder.name}
        </Link>
        <span className="doc-card-menu">
          <Menu
            label={`Actions for ${folder.name}`}
            entries={menu}
            trigger={(props) => (
              <button {...props} type="button" className="icon-btn" aria-label="Actions">
                <Icon name="more" size={16} />
              </button>
            )}
          />
        </span>
      </div>
      <div className="doc-card-meta">
        {builtIn ? <BuiltInChip /> : null}
        <VisibilityChip own={folder.visibility} through={liveReach(folder)} />
        {folder.visibility && folder.visibility !== "private" ? (
          <ExpiryChip expiresAt={folder.expiresAt ?? null} onOpen={onShare} of="folder" />
        ) : null}
        {sync.map((words) => (
          <SyncChip key={words.kind} words={words} onOpen={words.kind === "attention" ? onAttention : null} />
        ))}
        {builtIn ? null : (
          <span className="doc-card-stat">
            {folder.members.length} {folder.members.length === 1 ? "person" : "people"}
          </span>
        )}
      </div>
    </div>
  );
}

export function DocList({
  view: given = "everything",
  githubReturn = null,
  onGithubReturnTaken,
}: {
  view?: Exclude<WorkspaceView, "folder">;
  /** Back from GitHub to this folder, as the route read it from the address and took it out (App.tsx `WorkspaceRoute`, SPEC §27). */
  githubReturn?: { folderId: string; start: GitHubStart } | null;
  /** Called once the dialog has it, so a later mount does not open it again. */
  onGithubReturnTaken?: () => void;
} = {}) {
  const params = useParams();
  // A folder's address names it; everything else is the kind of page routed here.
  const view: WorkspaceView = params.folderId ? "folder" : given;
  const folderId = params.folderId ?? null;
  const across = view === "recent" || view === "shared";
  // The space whose root this page is, if it is one. A folder's contents are
  // all of its kind already, so only a root has to choose (SPEC §26).
  const rootKind = kindOfView(view);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, emailLower } = useAuth();
  const singleColumn = useIsSingleColumn();
  const agent = useHandoff();
  // "Send to another agent…" from a card's menu, for that card's hand-off (ADR 0050).
  const [agentFor, setAgentFor] = useState<Handoff | null>(null);
  const [query, setQuery] = useSearchParams();
  // Built in, both spaces at once, for every page: the rail lists it on all
  // of them (SPEC §26). Asked again on each visit to a Templates or Design
  // systems root, whose Used before is read from the same answer.
  const rootVisit = useRef("");
  if (view === "templates" || view === "designs") rootVisit.current = `${view}:${location.key}`;
  const { catalogue, platform } = usePlatform(Boolean(emailLower), `${emailLower}|${rootVisit.current}`);
  /** A superadmin, who keeps the platform folders as their owners keep any folder. */
  const keeps = platform.maintains;
  // The answer holds both spaces' Used before; a root shows its own kind's.
  const usedHere = useMemo(
    () => (catalogue && rootKind ? { ...catalogue, usedBefore: catalogue.usedBefore.filter((i) => i.kind === rootKind) } : catalogue),
    [catalogue, rootKind],
  );
  /** The template the Use panel is open on. */
  const [using, setUsing] = useState<UseTarget | null>(null);
  /** The document "Make a template from this…" is open on. */
  const [templating, setTemplating] = useState<DocMeta | null>(null);
  /** The Documents folder "Folder design…" is open on, by id: read live from the list. */
  const [designing, setDesigning] = useState<string | null>(null);
  /** The folder Connect to GitHub… is open on, by id, read live from the list, and where the dialog starts (SPEC §27). */
  const [github, setGithub] = useState<{ folderId: string; start: GitHubStart } | null>(null);
  /** Whether this account may sync with GitHub here. No until the server says yes. */
  const [githubOn, setGithubOn] = useState(false);
  /** GitHub's website as the server names it, for links there. */
  const [githubWeb, setGithubWeb] = useState<string | undefined>(undefined);
  // "Start from a template" in a Documents folder says where the new document goes.
  const putIn = (location.state as { putIn?: string | null } | null)?.putIn ?? null;

  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [folders, setFolders] = useState<FolderMeta[]>([]);
  const [teams, setTeams] = useState<TeamMeta[]>([]);
  const [account, setAccount] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);
  // Folders arrive on their own listener. Until they have, a workspace holding
  // only folders would be announced as empty.
  const [foldersLoading, setFoldersLoading] = useState(true);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [search, setSearch] = useState("");
  // Kept on the account and copied into this browser (ADR 0041), so opening a
  // document and coming back, or signing in somewhere else, finds the
  // workspace as it was left.
  const [sort, setSort] = useViewChoice<SortKey>("sort", "recent", isSortKey);
  const [layout, setLayout] = useViewChoice(LAYOUT[view].key, LAYOUT[view].initial, isLayout);
  const [filters, setFilters] = useViewChoice("recentFilters", NO_FILTERS, isRecentFilters);
  // Your own reads, for Recent: kept between visits to it while this page
  // stays mounted, so coming back does not blank the list while they reload.
  const [reads, setReads] = useState<{ status: "loading" | "ready" | "failed"; map: Map<string, number> | null }>({
    status: "loading",
    map: null,
  });
  const [drawer, setDrawer] = useState(false);
  // Picking a folder is what the drawer was opened for, and it lay over the result.
  useEffect(() => setDrawer(false), [folderId, view]);
  const [uploading, setUploading] = useState(false);
  // A document brings its visibility triple along; a folder its level and date.
  const [sharing, setSharing] = useState<{
    target: ShareTarget;
    visibility?: VisibilityState;
    /** Its owner, or a superadmin on what is built in (SPEC §26). */
    manages: boolean;
    /** Who its folder lets read it, worded as the viewer's Share words it (SPEC §26). */
    filed?: Readership;
    /** Who reads it on GitHub too, and for a synced root the warning on its visibility (SPEC §27). */
    github?: { line: string; who: string; via?: string; repo?: string };
    syncWarning?: string;
  } | null>(null);
  const [moving, setMoving] = useState<{
    kind: "doc" | "folder";
    id: string;
    title: string;
    folderId: string | null;
    space: Kind;
    /** A document shared with this account: filed in a folder of theirs, its home left alone (ADR 0055). */
    filing?: { ownerName: string; upTo: Role | null };
    /** The document, for what filing or moving it does on GitHub. */
    doc?: DocMeta;
  } | null>(null);
  /** The document a new version is being uploaded to, by id: read live from the list. */
  const [revising, setRevising] = useState<string | null>(null);
  /** The document being renamed, by id: its title is read live from the list. */
  const [renaming, setRenaming] = useState<string | null>(null);
  /** The document Fork is asking about. */
  const [forkOf, setForkOf] = useState<DocMeta | null>(null);
  /** `{ done, total, fraction }` while a dropped batch is in flight. */
  const [dropping, setDropping] = useState<{
    done: number;
    total: number;
    fraction: number;
  } | null>(null);

  useEffect(() => {
    if (!emailLower) return;
    const stopDocs = listMyDocs(
      emailLower,
      (next) => {
        setDocs(next);
        setLoading(false);
      },
      (err) => {
        toast.error(err.message);
        setLoading(false);
      },
    );
    const stopFolders = listMyFolders(
      emailLower,
      (next) => {
        setFolders(next);
        setFoldersLoading(false);
      },
      () => {
        setFolders([]);
        setFoldersLoading(false);
      },
    );
    const stopTeams = listMyTeams(emailLower, setTeams, () => setTeams([]));
    return () => {
      stopDocs();
      stopFolders();
      stopTeams();
    };
  }, [emailLower, toast]);

  useTeamArrival(teams, user?.uid, emailLower);

  useEffect(() => {
    if (!user) return;
    return watchUser(user.uid, setAccount);
  }, [user]);

  // What the pages and the rail draw: the person's own folders and items,
  // then the platform folders' that they are not a member of, which is
  // everybody's but a superadmin's (SPEC §26). The dialogs that file
  // something keep to the person's own, where they may file it.
  const allFolders = useMemo(() => withPlatform(folders, platform.folders, (f) => f.folderId), [folders, platform]);
  const allDocs = useMemo(() => withPlatform(docs, platform.docs, (d) => d.docId), [docs, platform]);
  // Links to GitHub's own pages: asked for only once something listed or open is synced, so a workspace with nothing synced makes no request (O2).
  const linksWeb = useGitHubWeb(useMemo(() => allFolders.some((f) => f.sync?.conn) || allDocs.some((d) => d.sync?.conn), [allFolders, allDocs]), emailLower);
  const builtIn = useMemo(() => builtInFolders(allFolders, platform), [allFolders, platform]);
  const isBuiltIn = (id: string | null | undefined) => Boolean(id && builtIn.has(id));
  // The page is a platform folder this account does not keep: its own, to read and use from.
  const builtInHere = isBuiltIn(folderId);
  const locked = builtInHere && !keeps;

  const openUse = useCallback(
    (item: { id: string; address?: string; title: string; design?: CatalogueItem["design"] }) =>
      setUsing({ id: item.id, address: item.address, title: item.title, design: item.design }),
    [],
  );

  // Back from signing up to use a template (pages/Templates.tsx): its panel
  // opens once the catalogue has answered, and the parameter goes, so a
  // reload does not open it again. One the catalogue does not list is opened
  // on its own page, which knows it.
  const useId = view === "templates" ? query.get(USE_INTENT) : null;
  useEffect(() => {
    if (!useId || !catalogue) return;
    setQuery(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(USE_INTENT);
        return next;
      },
      { replace: true },
    );
    const found = catalogueItems(catalogue).find((i) => i.id === useId);
    if (found) openUse(found);
    else navigate(`/d/${encodeURIComponent(useId)}?${USE_INTENT}=1`);
  }, [useId, catalogue, setQuery, navigate, openUse]);

  // Asked once this account owns a folder, since only a folder's owner is
  // ever offered it; anyone else's workspace never asks. The answer is kept
  // for the tab, per account (SPEC §27).
  const ownsAFolder = useMemo(() => folders.some((f) => f.ownerEmail === emailLower), [folders, emailLower]);
  useEffect(() => {
    if (!ownsAFolder || !emailLower || githubOn) return;
    let live = true;
    void githubAvailability(emailLower).then((answer) => {
      if (live && answer.available) {
        setGithubOn(true);
        setGithubWeb(answer.web);
      }
    });
    return () => {
      live = false;
    };
  }, [ownsAFolder, emailLower, githubOn]);

  // Back from GitHub: the route has already taken the state and the code out
  // of the address. The dialog opens, and exchanges the code once, only when
  // the server says sync is on for this account: anyone can make a link that
  // looks like a way back, and where sync is off no screen may show anything
  // of GitHub (SPEC §27, O1). Otherwise the return is dropped without a word.
  useEffect(() => {
    if (!githubReturn || !emailLower) return;
    let live = true;
    void githubAvailability(emailLower).then((answer) => {
      if (!live) return;
      if (answer.available) {
        setGithubOn(true);
        setGithubWeb(answer.web);
        setGithub(githubReturn);
      }
      onGithubReturnTaken?.();
    });
    return () => {
      live = false;
    };
  }, [githubReturn, onGithubReturnTaken, emailLower]);

  // Fetched again on every visit to Recent: a read moves with every minute
  // somebody spends in a document, and none of it is live.
  const uid = user?.uid;
  useEffect(() => {
    if (view !== "recent" || !uid) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timed out")), READS_TIMEOUT_MS);
    });
    Promise.race([listMyReading(uid, RECENT_READS_LIMIT), late])
      .then((map) => {
        if (live) setReads({ status: "ready", map });
      })
      .catch(() => {
        // The index still building after a deploy, offline, or refused: the
        // new versions alone, said so, rather than an error page (ADR 0027).
        if (live) setReads((prev) => (prev.map ? prev : { status: "failed", map: null }));
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [view, uid]);

  const defaultMarkingRef = useRef(DEPLOYMENT_MARKING as Marking);
  defaultMarkingRef.current = account?.defaultMarking ?? DEPLOYMENT_MARKING;
  /**
   * What a drop is made as, in Templates or Design systems (SPEC §26): the
   * space of the folder it landed on, else of this page, which is set below
   * once the open folder is known. Undefined for Documents.
   */
  const uploadSpaceRef = useRef<"templates" | "designs" | undefined>(undefined);
  const foldersRef = useRef<FolderMeta[]>([]);
  foldersRef.current = allFolders;
  const spaceOfDrop = (target: string | null) => {
    const into = target ? foldersRef.current.find((f) => f.folderId === target) : undefined;
    if (!into) return uploadSpaceRef.current;
    const kind = kindOf(into);
    return kind === "document" ? undefined : (SPACE[kind].param as "templates" | "designs");
  };

  /**
   * Upload dropped files where they landed.
   *
   * No dialog: everything the dialog collects is already determined by the
   * drop. The server derives the title from the document exactly as it does
   * for an untitled dialog upload, the marking comes from the account default, and
   * the folder from what was dropped on. Asking again would be asking somebody
   * to confirm what they just did.
   *
   * Sequential rather than parallel, because each upload streams a whole bundle
   * and the progress figure has to mean something. The list is live, so each
   * document appears as it lands.
   */
  /**
   * Each item dropped on the workspace is a document of its own, as a file
   * always was: a page, a zip, or now a folder with a page and its files. A
   * picture on its own is not a page, and is turned away with what to drop
   * instead; so is anything the deployment would refuse, before it is sent.
   */
  const uploadFiles = useCallback(
    async (dropped: Promise<Pick[]>, target: string | null) => {
      const planned = (await dropped).map((pick) => ({ pick, plan: planNew(pick) }));
      for (const { pick, plan } of planned) {
        if (plan.problems.length > 0) toast.error(`${pickSummary(pick).name}: ${plan.problems[0]}`);
      }
      const usable = planned.filter(({ plan }) => plan.problems.length === 0);
      if (usable.length === 0) return;

      let done = 0;
      setDropping({ done: 0, total: usable.length, fraction: 0 });
      // Dropped into Templates or Design systems, it is made as one.
      const space = spaceOfDrop(target);
      for (const { pick, plan } of usable) {
        try {
          const result = await publishNew(plan, {
            folderId: target,
            marking: defaultMarkingRef.current,
            ...(space ? { space } : {}),
            onProgress: (fraction) =>
              setDropping({ done, total: usable.length, fraction }),
          });
          logEvent({ name: "doc_publish", params: { source: "upload", format: result.format } });
          // Staying put is what makes dropping several files work, so the way
          // to the document is offered rather than taken.
          toast.show(`Uploaded ${result.title}.`, {
            label: "Open",
            onSelect: () => navigate(`/d/${result.docId}`),
          });
        } catch (e) {
          toast.error(`${pickSummary(pick).name}: ${(e as Error).message}`);
        }
        done += 1;
        setDropping({ done, total: usable.length, fraction: 0 });
      }
      setDropping(null);
    },
    [navigate, toast],
  );

  const workspaceDrop = useFileDrop(
    useCallback((_files: File[], picks: Promise<Pick[]>) => void uploadFiles(picks, folderId), [uploadFiles, folderId]),
    dropping === null && !locked,
  );

  const me = emailLower ?? "";
  const haveReads = reads.status === "ready";
  const recent: RecentRow[] = useMemo(
    () => (view === "recent" ? recentRows(docs, reads.map, me, Date.now()) : []),
    [view, docs, reads.map, me],
  );
  const recentShown = useMemo(() => filterRecent(recent, filters, me, haveReads), [recent, filters, me, haveReads]);
  const recentById = useMemo(() => new Map(recentShown.map((r) => [r.doc.docId, r])), [recentShown]);

  // A search reaches every document of every kind, from any page; otherwise
  // each kind of page has its own selection, and a space's root its own kind's.
  // Shared with me is what people shared: a superadmin is a member of all that
  // is built in, which nobody shared with them (SPEC §26).
  const visibleDocs = useMemo(() => {
    if (search) return sortDocs(filterDocs(allDocs, search), sort);
    if (view === "recent") return recentShown.map((r) => r.doc);
    if (view === "shared") return sortDocs(docs.filter((d) => d.ownerEmail !== me && !(d.folderId && builtIn.has(d.folderId))), sort);
    // A folder lists what is filed there, by anyone; a space's root, what no
    // folder this account can open holds (ADR 0055).
    const here = folderId ? docsInFolder(allDocs, folderId) : docsAtSpaceRoot(allDocs, allFolders);
    return sortDocs(rootKind ? here.filter((d) => kindOf(d) === rootKind) : here, sort);
  }, [docs, allDocs, allFolders, builtIn, folderId, search, sort, view, recentShown, me, rootKind]);

  // Recent and Shared with me list documents; shared folders are in the rail.
  const visibleFolders = useMemo(() => {
    if (across && !search) return [];
    const scoped = search
      ? allFolders
      : allFolders.filter((f) => (f.parentId ?? null) === folderId && (!rootKind || kindOf(f) === rootKind));
    return filterFolders(scoped, search).sort((a, b) => a.name.localeCompare(b.name));
  }, [allFolders, folderId, search, across, rootKind]);

  // Drawn a batch at a time, folders then documents, and the next batch as
  // the end comes within reach. Everything above still sees the whole list.
  const batch = useIncremental(
    visibleFolders.length + visibleDocs.length,
    JSON.stringify([view, folderId, search, sort, layout, filters]),
    { remember: { at: location.key, ready: !(loading || foldersLoading || (view === "recent" && reads.status === "loading")) } },
  );
  const shownFolders = useMemo(() => visibleFolders.slice(0, batch.shown), [visibleFolders, batch.shown]);
  const shownDocs = useMemo(
    () => visibleDocs.slice(0, Math.max(0, batch.shown - visibleFolders.length)),
    [visibleDocs, visibleFolders.length, batch.shown],
  );

  const folderById = useMemo(() => new Map(allFolders.map((f) => [f.folderId, f])), [allFolders]);

  // Back from GitHub, or carrying on, for a folder the person's list does not
  // hold once it has loaded: trashed meanwhile, or no longer theirs. Said in
  // words, since the dialog has no folder to open on (SPEC §27).
  useEffect(() => {
    if (!github || github.start.kind === "open" || foldersLoading || folderById.has(github.folderId)) return;
    setGithub(null);
    toast.error("That folder isn't here any more, so it couldn't be connected.");
  }, [github, foldersLoading, folderById, toast]);
  // Two documents in this list with one title: what tells each apart (SPEC §13).
  const twins = useMemo(() => twinMarks(visibleDocs), [visibleDocs]);

  // Covers nobody has captured yet are filled in here, for the cards on
  // screen, by an editor's browser. The viewer captures on open; this is for
  // every document nobody has opened since (SPEC §6d). Where the page draws
  // a platform folder, or is one, everything beneath it is handed too, so a
  // superadmin, who is an approver of what is built in, fills them in over a
  // visit or two to Built in, as nobody opens them in an editor (SPEC §26).
  const backfillDocs = useMemo(() => {
    const under = new Set(shownFolders.filter((f) => builtIn.has(f.folderId)).map((f) => f.folderId));
    if (folderId && builtIn.has(folderId)) under.add(folderId);
    if (!under.size) return shownDocs;
    const beneath = allDocs.filter((d) => {
      if (!d.folderId || !builtIn.has(d.folderId)) return false;
      return under.has(d.folderId) || (folderById.get(d.folderId)?.ancestors.some((id) => under.has(id)) ?? false);
    });
    return withPlatform(shownDocs, beneath, (d) => d.docId);
  }, [shownDocs, shownFolders, builtIn, folderId, allDocs, folderById]);
  useCoverBackfill(backfillDocs, emailLower ?? "");

  const defaultMarking: Marking = account?.defaultMarking ?? DEPLOYMENT_MARKING;

  /** Its owner manages its sharing, place and Trash; so does a superadmin, for what is built in (SPEC §26). */
  const manages = (item: { ownerEmail: string }, folder: string | null | undefined) =>
    item.ownerEmail === emailLower || (keeps && isBuiltIn(folder));

  const shareDoc = (doc: DocMeta) => {
    const filedIn = doc.folderId ? allFolders.find((f) => f.folderId === doc.folderId) : undefined;
    setSharing({
      target: {
        kind: "doc",
        id: doc.docId,
        address: addressOf(doc),
        title: doc.title,
        ownerEmail: doc.ownerEmail,
        ownerUid: doc.ownerUid,
        viewers: doc.viewers,
        editors: doc.editors,
        suggesters: doc.suggesters,
        approvers: doc.approvers,
        members: doc.members,
        editorMembers: doc.editorMembers,
        approverMembers: doc.approverMembers,
        reshare: doc.reshare,
      },
      visibility: visibilityStateOf(doc),
      manages: manages(doc, doc.folderId),
      filed: readership(filedIn, emailLower ?? ""),
      // Its own marker, or its folder's: the first-publish notice says the same.
      github: itemAudience(doc.sync ?? filedIn?.sync, allFolders),
    });
  };

  const shareFolder = (folder: FolderMeta) =>
    setSharing({
      target: {
        kind: "folder",
        id: folder.folderId,
        title: folder.name,
        ownerEmail: folder.ownerEmail,
        viewers: folder.viewers,
        editors: folder.editors,
        suggesters: folder.suggesters,
        approvers: folder.approvers,
        members: folder.members,
      },
      visibility: folderVisibilityStateOf(folder),
      manages: manages(folder, folder.folderId),
      github: itemAudience(folder.sync, allFolders),
      syncWarning: visibilityWarning(folder) ?? undefined,
    });

  // A search reaches into every folder, so what it finds says where each is.
  // The same test the scoping above uses, so the two never disagree; Recent
  // and Shared with me always come from every folder.
  // The same lists are the ones that mix documents, templates and design
  // systems, so they are the ones that mark which is which (SPEC §26).
  const spansFolders = Boolean(search) || across;
  const placeOf = (id: string | null | undefined, kind: Kind) => locationOf(id, allFolders, kind) ?? UNREADABLE_FOLDER;
  // Owners by short name (ADR 0040), asked for once each however many they own.
  usePeople(useMemo(() => [...docs, ...folders].map((item) => ({ uid: item.ownerUid, email: item.ownerEmail })), [docs, folders]));
  const nameOf = (item: { ownerUid: string | null; ownerEmail: string }) => personName({ uid: item.ownerUid, email: item.ownerEmail });
  // What is built in is nobody's to name: the catalogue says whose it is to nobody (SPEC §26).
  const ownerLabel = (item: { ownerUid: string | null; ownerEmail: string }, folder: string | null | undefined) =>
    isBuiltIn(folder) ? "Built in" : item.ownerEmail === emailLower ? "You" : nameOf(item);
  /** On Recent, and not while a search is on: why each document is there, in place of its owner, update and reads. */
  const reasonFor = (doc: DocMeta) => {
    if (search || view !== "recent") return undefined;
    const row = recentById.get(doc.docId);
    return row ? <RecentReason row={row} me={me} /> : undefined;
  };
  /**
   * In a folder, and not while a search is on: who added a document somebody
   * filed there besides its home (ADR 0055). Shown with its owner, update and
   * reads, never in their place.
   */
  const addedByFor = (doc: DocMeta) => {
    if (search || view === "recent" || !folderId || doc.folderId === folderId) return undefined;
    const filing = doc.placements?.find((p) => p.folderId === folderId);
    return filing ? <AddedBy byUid={filing.byUid} myUid={user?.uid ?? null} /> : undefined;
  };
  // The folder this page is showing, looked up once for its header, its name
  // and whether this account can see it at all.
  const current = folderId ? folderById.get(folderId) : undefined;
  // The space this page is in: its root's, or the open folder's.
  const spaceKind: Kind = rootKind ?? kindOf(current);
  // Inside a synced folder everything is on GitHub, so a chip on each item would say nothing: only what is not, and the folders' rollups, show.
  // Recent, Shared with me and the spaces' roots hold items from anywhere, so they never go quiet.
  const syncQuiet = view === "folder" && current !== undefined && (syncRootOf(current) !== null || insideSyncedTree(current));
  // Who added a document that goes to GitHub through somebody's listing, for the words of a hold that names them.
  usePeople(allDocs.flatMap((d) => { const by = adderOf(d); return by && by !== user?.uid ? [{ uid: by, email: "" }] : []; }));
  // In a synced folder, a document listed there that is not on GitHub through it says so, from what this list holds and nothing more (O3).
  const docSync = (doc: DocMeta) =>
    (view === "folder" ? notOnGitHub(doc, current, allFolders) : null) ??
    docChip(doc, rootOf(doc.sync, allFolders), {
      quiet: syncQuiet,
      viewer: false,
      folders: allFolders,
      uid: user?.uid,
      nameOf: (uid) => givenName({ uid, email: "" }),
    });
  const folderSync = (folder: FolderMeta) => folderChips(folder, allFolders, { quiet: syncQuiet });
  const headerSync = view === "folder" && current ? folderChips(current, allFolders, { quiet: false }) : [];
  /**
   * A folder's "needs attention" chip opens the GitHub window of the mapping it is in, whose list says what each item needs, for
   * whoever that window is for: the mapping's root's owner, while sync is on for them. Anyone else's chip says its sentence.
   */
  const attentionOf = (folder: FolderMeta): (() => void) | null => {
    const root = rootOf(folder.sync, allFolders);
    if (!githubOn || !root || root.ownerEmail !== emailLower || !syncRootOf(root)) return null;
    return () => setGithub({ folderId: root.folderId, start: { kind: "open" } });
  };
  const currentFolderName = current?.name ?? SPACE[spaceKind].name;
  const uploadSpace = spaceKind === "document" ? undefined : (SPACE[spaceKind].param as "templates" | "designs");
  uploadSpaceRef.current = uploadSpace;

  /**
   * Filing is sharing, and filing under a shared folder is sharing with
   * strangers (SPEC §13). Nobody is emailed, so this is where the person who
   * filed it finds out.
   */
  const sayWhoCanReadNow = (kind: "doc" | "folder", title: string, target: string | null) => {
    const reach = liveReach(target ? folderById.get(target) : undefined);
    if (!reach) return;
    const who = reach === "public" ? "anyone" : "anyone with its link";
    toast.show(
      kind === "doc"
        ? `“${title}” can now be read by ${who}, through the folder it is in.`
        : `Everything in “${title}” can now be read by ${who}, through the folder it is in.`,
    );
  };

  const revisingDoc = revising ? (docs.find((d) => d.docId === revising) ?? null) : null;
  const renamingDoc = renaming ? (allDocs.find((d) => d.docId === renaming) ?? null) : null;

  /** What only those who keep a built-in item or folder may do, left off for everybody else (SPEC §26). */
  const KEEPERS_ONLY = new Set(["share", "rename", "move", "upload-version", "design", "sep", "trash"]);

  // What a card's "Send to your agent" hands over. A card is reached by its
  // listing, never by a link key, so none is in it.
  const handoffOf = (doc: DocMeta): Handoff => ({
    text: () =>
      agentHandoff({
        origin: window.location.origin,
        item: { id: doc.docId, address: addressOf(doc), title: doc.title, kind: kindOf(doc) },
      }),
  });

  const docMenu = (doc: DocMeta): MenuEntry[] => {
    const owns = manages(doc, doc.folderId);
    const kind = kindOf(doc);
    // Until its first publish a copy is its owner's alone: no sharing, no forks (SPEC §26).
    const unpublished = Boolean(doc.unpublished);
    // Only once it has reached GitHub, and only where the root, whose marker names the repository, is in this person's list.
    const onGitHub = linksWeb ? docOnGitHub(doc, allFolders, linksWeb) : null;
    const entries: MenuEntry[] = [
      ...(kind === "template"
        ? [{ id: "use", label: "Use this template", onSelect: () => openUse({ id: doc.docId, address: addressOf(doc), title: doc.title }) }]
        : []),
      { id: "open", label: "Open", onSelect: () => navigate(`/d/${doc.docId}`) },
      ...githubEntries(onGitHub),
      ...handoffEntries(agent, handoffOf(doc), { onPickAnother: () => setAgentFor(handoffOf(doc)) }),
      {
        // Everyone it is shared with sees who owns it and who has access;
        // what they may change there is the dialog's to say (SPEC §2).
        id: "share",
        label: "Share…",
        disabled: unpublished,
        reason: "Publish it first: until then only you can see it.",
        onSelect: () => shareDoc(doc),
      },
      {
        // Its owner's and editors', as the viewer and the explorer offer it (SPEC §13).
        id: "rename",
        label: "Rename…",
        disabled: !offersRename(doc, me),
        reason: isDocEditor(doc, me)
          ? "It has expired: change or clear its expiry to rename it."
          : `Only ${nameOf(doc)} and its editors can rename it.`,
        onSelect: () => setRenaming(doc.docId),
      },
      {
        // Its owner moves its home, which changes who can read it. Anyone
        // else it is shared with files it in a folder of theirs, its home
        // left where its owner keeps it (SPEC §13, ADR 0055).
        id: "move",
        label: owns ? "Move…" : "Add to my folder…",
        onSelect: () => {
          const cap = shareCapOf(doc, me);
          setMoving({
            kind: "doc",
            id: doc.docId,
            title: doc.title,
            folderId: owns ? (doc.folderId ?? null) : (doc.placements?.find((p) => p.byUid === user?.uid)?.folderId ?? null),
            space: kindOf(doc),
            doc,
            ...(owns ? {} : { filing: { ownerName: nameOf(doc), upTo: cap === null || cap === "owner" ? null : cap } }),
          });
        },
      },
      // Only to the real editor set, as the server asks (SPEC §2); hidden
      // rather than disabled, as the viewer's menu does, since a reader was
      // never going to publish here.
      ...(offersVersionUpload(doc, emailLower)
        ? [{ id: "upload-version", label: "Upload a new version…", onSelect: () => setRevising(doc.docId) }]
        : []),
      {
        // Asks for its title and folder first, then goes straight into the
        // fork (SPEC §21).
        id: "fork",
        label: "Fork",
        disabled: unpublished,
        reason: "Publish it first: until then it can't be copied.",
        onSelect: () => setForkOf(doc),
      },
      ...(kind === "document"
        ? [{
            id: "make-template",
            label: "Make a template from this…",
            disabled: unpublished,
            reason: "Publish it first: until then it can't be copied.",
            onSelect: () => setTemplating(doc),
          }]
        : []),
      { id: "sep", separator: true },
      {
        id: "trash",
        label: "Move to Trash",
        danger: true,
        disabled: !owns,
        reason: `Only ${nameOf(doc)} can move this to the Trash.`,
        onSelect: () => void moveToTrash(toast, "doc", doc.docId, doc.title),
      },
    ];
    return isBuiltIn(doc.folderId) && !keeps ? entries.filter((e) => !KEEPERS_ONLY.has(e.id)) : entries;
  };

  const folderMenu = (folder: FolderMeta): MenuEntry[] => {
    const owns = manages(folder, folder.folderId);
    const entries: MenuEntry[] = [
      { id: "open", label: "Open", onSelect: () => navigate(`/folder/${folder.folderId}`) },
      {
        id: "share",
        label: "Share…",
        disabled: !owns,
        reason: `Only ${nameOf(folder)} can change sharing.`,
        onSelect: () => shareFolder(folder),
      },
      {
        id: "rename",
        label: "Rename…",
        onSelect: () => {
          const name = window.prompt("New name", folder.name);
          if (name)
            void toast
              .during("Renaming…", renameItem("folder", folder.folderId, name))
              .catch((e) => toast.error(e.message));
        },
      },
      {
        id: "move",
        label: "Move…",
        disabled: !owns,
        reason: `Only ${nameOf(folder)} can move this folder: moving it changes who can read everything in it.`,
        onSelect: () =>
          setMoving({
            kind: "folder",
            id: folder.folderId,
            title: folder.name,
            folderId: folder.parentId,
            space: kindOf(folder),
          }),
      },
      // A Documents folder's design dresses what is published into it, chosen
      // by its owners and editors (SPEC §25). Templates and design systems carry their own.
      ...(kindOf(folder) === "document"
        ? [{
            id: "design",
            label: "Folder design…",
            disabled: !isDocEditor(folder, me),
            reason: `Only ${nameOf(folder)} and the folder's editors can choose its design.`,
            onSelect: () => setDesigning(folder.folderId),
          }]
        : []),
      // Its owner's alone, and hidden from everyone else rather than
      // disabled, so a workspace that never syncs looks as it always did.
      // Never on what is built in, nor beneath a synced folder; on a synced
      // folder itself, it opens the connection (SPEC §27).
      ...(githubOn && folder.ownerEmail === emailLower && !isBuiltIn(folder.folderId) && !insideSyncedTree(folder)
        ? [{
            id: "github",
            label: syncRootOf(folder) ? "GitHub…" : "Connect to GitHub…",
            onSelect: () => setGithub({ folderId: folder.folderId, start: { kind: "open" } }),
          }]
        : []),
      { id: "sep", separator: true },
      {
        id: "trash",
        label: "Move to Trash",
        danger: true,
        disabled: !owns,
        reason: `Only ${nameOf(folder)} can move this folder to the Trash.`,
        onSelect: () => {
          // The one that asks: a folder takes everything in it, other
          // people's documents too, and they are told only by finding them
          // in their own Trash.
          if (
            !window.confirm(
              `Move “${folder.name}” and everything in it to the Trash? Anything in it that other people own goes too, and each of them can restore their own.`,
            )
          ) {
            return;
          }
          // Trashed from inside itself, the page would be left on a folder
          // only its owner can still see, in the Trash. Go up first.
          if (folder.folderId === folderId) {
            navigate(folder.parentId ? `/folder/${folder.parentId}` : SPACE[kindOf(folder)].root);
          }
          void moveToTrash(toast, "folder", folder.folderId, folder.name);
        },
      },
    ];
    return isBuiltIn(folder.folderId) && !keeps ? entries.filter((e) => !KEEPERS_ONLY.has(e.id)) : entries;
  };

  // A folder this account is not a member of: its link may still open it,
  // read-only, exactly as it would for somebody signed out (SPEC §17). Not
  // before the platform folders have answered: nobody is a member of Built in
  // but its keepers, and it opens here, as the workspace (SPEC §26).
  if (folderId && !foldersLoading && catalogue !== null && !current) return <SharedFolder />;

  // The open folder's own actions sit beside its name: sharing a folder used
  // to mean going up a level to find its card's menu. Its menu is the card's,
  // less "Open" (this is it) and, for its owner, less the Share the button
  // beside it already is; anyone else keeps Share there, disabled, with the
  // reason. A built-in folder its reader does not keep has none at all.
  const ownsCurrent = current ? manages(current, current.folderId) : false;
  const headerOmits = ownsCurrent ? ["open", "share"] : ["open"];
  const headerEntries = current ? folderMenu(current).filter((e) => !headerOmits.includes(e.id)) : [];
  // A synced folder's own page on GitHub, only once GitHub holds something at or beneath it (`folderOnGitHub`).
  const headerGitHub = current && linksWeb ? folderOnGitHub(current, allFolders, allDocs, linksWeb) : null;

  return (
    <div className="workspace">
      <FolderTree folders={allFolders} currentFolderId={folderId} drawerOpen={drawer} page={view satisfies WorkspacePage} />
      {drawer ? (
        <button type="button" className="drawer-scrim" aria-label="Close the folder list" onClick={() => setDrawer(false)} />
      ) : null}

      {/* The drop zone is the whole column, not just the grid: "free space" on
          a workspace with two documents in it is mostly below them. */}
      <div
        className="workspace-main"
        data-drop-over={workspaceDrop.over || undefined}
        {...workspaceDrop.handlers}
      >
        <div className="workspace-head">
          {view === "recent" ? (
            <h1 className="workspace-title">Recent</h1>
          ) : view === "shared" ? (
            <h1 className="workspace-title">Shared with me</h1>
          ) : (
            <Breadcrumb folderId={folderId} folders={allFolders} kind={spaceKind} />
          )}
          {headerSync.map((words) => (
            <SyncChip key={words.kind} words={words} onOpen={words.kind === "attention" && current ? attentionOf(current) : null} />
          ))}
          {current && (ownsCurrent || headerEntries.length > 0 || headerGitHub) ? (
            <div className="workspace-head-actions">
              {headerGitHub ? (
                <a className="btn btn-sm workspace-head-github" href={headerGitHub.href} target="_blank" rel="noopener noreferrer" aria-label={headerGitHub.name}>
                  Open on GitHub ↗
                </a>
              ) : null}
              {ownsCurrent ? (
                <button type="button" className="btn btn-sm" onClick={() => shareFolder(current)}>
                  <Icon name="share" size={15} /> Share
                </button>
              ) : null}
              {headerEntries.length > 0 ? (
                <MoreMenu label="Folder actions" menuLabel={`Actions for ${current.name}`} entries={headerEntries} />
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="workspace-toolbar">
          {singleColumn ? (
            <button
              type="button"
              className="btn btn-sm"
              aria-expanded={drawer}
              onClick={() => setDrawer((v) => !v)}
            >
              <Icon name="folder" size={15} /> Folders
            </button>
          ) : null}

          <label className="visually-hidden" htmlFor="workspace-search">
            Search
          </label>
          <input
            id="workspace-search"
            className="input workspace-search"
            type="search"
            placeholder="Search everything"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* Recent's order is its point; a search on it is sorted as anywhere else. */}
          {view !== "recent" || search ? (
            <>
              <label className="visually-hidden" htmlFor="workspace-sort">
                Sort
              </label>
              <select
                id="workspace-sort"
                className="toolbar-select"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </>
          ) : null}

          <LayoutToggle layout={layout} onChange={setLayout} />

          <span style={{ flex: 1 }} />

          {/* Nothing is filed into a platform folder but by those who keep it (SPEC §26). */}
          {across || locked ? null : (
            <button
              type="button"
              className="btn btn-sm"
              disabled={creatingFolder}
              aria-busy={creatingFolder}
              onClick={() => {
                const name = window.prompt("Folder name");
                if (!name) return;
                setCreatingFolder(true);
                // At a space's root the new folder is that space's; inside a
                // folder it takes its parent's, which the server knows.
                void createFolder(name, folderId, rootKind ? SPACE[rootKind].param : undefined)
                  .catch((e) => toast.error(e.message))
                  .finally(() => setCreatingFolder(false));
              }}
            >
              <Icon name="plus" size={15} /> Folder
            </button>
          )}
          {locked ? null : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setUploading(true)}>
              <Icon name="upload" size={15} /> Upload
            </button>
          )}
        </div>

        {view === "recent" && !search ? (
          <div className="recent-filters" role="group" aria-label="Show only">
            {FILTERS.map((f) => {
              const unavailable = f.needsReads && reads.status === "failed";
              return (
                <button
                  key={f.key}
                  type="button"
                  className="chip recent-filter"
                  aria-pressed={filters[f.key] && !unavailable}
                  disabled={unavailable}
                  title={unavailable ? "Your reading history isn't available just now" : undefined}
                  onClick={() => setFilters({ ...filters, [f.key]: !filters[f.key] })}
                >
                  {/* An icon, never CSS content: generated text joins the
                      accessible name, and the button would be called
                      "✓ New since I read" while it is on. aria-pressed says it. */}
                  {filters[f.key] && !unavailable ? <Icon name="check" size={12} /> : null}
                  {f.label}
                </button>
              );
            })}
            {reads.status === "failed" ? (
              <span className="recent-note">Your reading history isn't available just now, so this shows new versions only.</span>
            ) : null}
          </div>
        ) : null}

        {/* Used before, a view across folders, above everything in the space;
            what is built in is one of its folders (SPEC §26). */}
        {(view === "templates" || view === "designs") && !search ? (
          <>
            <TemplateGallery catalogue={usedHere} onUse={view === "templates" ? openUse : undefined} />
            {usedHere && usedHere.usedBefore.length > 0 ? (
              <h2 className="template-gallery-title">{view === "templates" ? "All templates" : "All design systems"}</h2>
            ) : null}
          </>
        ) : null}

        {/* An account that owns nothing yet: the quickest way to a first document (SPEC §26). */}
        {view === "recent" && !search && !loading && !docs.some((d) => d.ownerEmail === me) ? (
          <p className="start-from-template">
            <Icon name="template" size={15} />
            <Link to={SPACE.template.root}>Start from a template</Link>
          </p>
        ) : null}

        {loading || foldersLoading || (view === "recent" && reads.status === "loading") ? (
          layout === "list" ? <RowSkeletons /> : <CardSkeletons />
        ) : visibleDocs.length === 0 && visibleFolders.length === 0 ? (
          <div className="empty-state">
            {search ? (
              <p>Nothing matches “{search}”.</p>
            ) : view === "recent" && recent.length > 0 ? (
              <>
                <p>Nothing matches these filters.</p>
                <button type="button" className="btn" onClick={() => setFilters(NO_FILTERS)}>
                  Clear filters
                </button>
              </>
            ) : view === "recent" ? (
              <>
                <h2>Nothing in the last 30 days</h2>
                <p>
                  What you read shows up here, and so does every new version
                  of a document you can read.
                </p>
                <p>
                  <Link to={SPACE.document.root}>Go to Documents</Link>
                </p>
              </>
            ) : view === "shared" ? (
              <>
                <h2>Nothing shared with you yet</h2>
                <p>When somebody shares a document with your address, it appears here the moment they do.</p>
              </>
            ) : view === "templates" ? (
              <>
                <h2>No templates yet</h2>
                <p>Copy any document as a template, or ask your agent to make one.</p>
              </>
            ) : view === "designs" ? (
              <>
                <h2>No design systems yet</h2>
                <p>Upload a DESIGN.md, or ask your agent to make one from your website.</p>
              </>
            ) : locked ? (
              <h2>Nothing here yet</h2>
            ) : (
              <>
                <h2>Nothing here yet</h2>
                <p>
                  {/* Worth saying on an empty workspace, because the alternative
                      is somebody concluding the share never arrived. */}
                  Upload a document to get started. Anything somebody shares with
                  your address appears here the moment they share it.
                </p>
                <p className="empty-state-actions">
                  <button type="button" className="btn btn-primary" onClick={() => setUploading(true)}>
                    Upload a document
                  </button>
                  {spaceKind === "document" ? (
                    <Link className="btn" to={SPACE.template.root} state={{ putIn: folderId }}>
                      Start from a template
                    </Link>
                  ) : null}
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            {layout === "list" ? (
              <DocTable
                showLocation={spansFolders}
                sort={sort}
                onSort={view === "recent" && !search ? undefined : setSort}
                recent={view === "recent" && !search}
              >
                {shownFolders.map((folder) => (
                  <FolderRow
                    key={folder.folderId}
                    folder={folder}
                    menu={folderMenu(folder)}
                    onFiles={uploadFiles}
                    onShare={manages(folder, folder.folderId) ? () => shareFolder(folder) : undefined}
                    location={spansFolders ? placeOf(folder.parentId, kindOf(folder)) : undefined}
                    owner={ownerLabel(folder, folder.folderId)}
                    builtIn={isBuiltIn(folder.folderId)}
                    droppable={!isBuiltIn(folder.folderId) || keeps}
                    sync={folderSync(folder)}
                    onAttention={attentionOf(folder)}
                  />
                ))}
                {shownDocs.map((doc) => {
                  const isOwner = doc.ownerEmail === emailLower;
                  return (
                    <DocRow
                      key={doc.docId}
                      doc={doc}
                      through={liveReach(doc.folderId ? folderById.get(doc.folderId) : undefined)}
                      menu={docMenu(doc)}
                      onShare={manages(doc, doc.folderId) ? () => shareDoc(doc) : undefined}
                      showCover={isOwner || !isExpired(doc.expiresAt)}
                      location={spansFolders ? placeOf(doc.folderId, kindOf(doc)) : undefined}
                      owner={ownerLabel(doc, doc.folderId)}
                      reason={reasonFor(doc)}
                      addedBy={addedByFor(doc)}
                      showKind={spansFolders}
                      builtIn={isBuiltIn(doc.folderId)}
                      twinAddress={twins.get(doc.docId)?.address ?? null}
                      sync={docSync(doc)}
                    />
                  );
                })}
              </DocTable>
            ) : (
              <>
                {/* Two grids, not one: a folder has no cover, and in a row with
                    documents that do it would stretch to their height and stand
                    mostly empty. */}
                {shownFolders.length > 0 ? (
                  <div className="doc-grid">
                    {shownFolders.map((folder) => (
                      <FolderCard
                        key={folder.folderId}
                        folder={folder}
                        menu={folderMenu(folder)}
                        onFiles={uploadFiles}
                        onShare={manages(folder, folder.folderId) ? () => shareFolder(folder) : undefined}
                        builtIn={isBuiltIn(folder.folderId)}
                        droppable={!isBuiltIn(folder.folderId) || keeps}
                        sync={folderSync(folder)}
                        onAttention={attentionOf(folder)}
                      />
                    ))}
                  </div>
                ) : null}
                {shownDocs.length > 0 ? (
                  <div className="doc-grid">
                    {shownDocs.map((doc) => {
                      const isOwner = doc.ownerEmail === emailLower;
                      return (
                        <DocCard
                          key={doc.docId}
                          doc={doc}
                          through={liveReach(doc.folderId ? folderById.get(doc.folderId) : undefined)}
                          menu={docMenu(doc)}
                          onShare={manages(doc, doc.folderId) ? () => shareDoc(doc) : undefined}
                          showCover={isOwner || !isExpired(doc.expiresAt)}
                          location={spansFolders ? placeOf(doc.folderId, kindOf(doc)) : undefined}
                          reason={reasonFor(doc)}
                          addedBy={addedByFor(doc)}
                          showKind={spansFolders}
                          builtIn={isBuiltIn(doc.folderId)}
                          twinAddress={twins.get(doc.docId)?.address ?? null}
                          sync={docSync(doc)}
                        />
                      );
                    })}
                  </div>
                ) : null}
              </>
            )}
            <MoreItems list={batch} />
          </>
        )}
        {/* Below the list, as GitHub shows a directory's README, or below the empty state, where its editors can add one: a synced
            folder's own, once the lists have loaded, and never while a search spans every folder (SPEC §27). */}
        {view === "folder" && current && !search && !loading && !foldersLoading ? (
          <FolderReadme key={current.folderId} folder={current} docs={allDocs} editor={!locked && isDocEditor(current, me)} />
        ) : null}
      </div>

      {workspaceDrop.over ? (
        <div className="drop-hint" role="status">
          <Icon name="upload" size={18} />
          Drop to upload into {currentFolderName}
        </div>
      ) : null}

      {dropping ? (
        <div className="drop-hint" role="status" aria-live="polite">
          <span className="spinner" />
          Uploading {dropping.done + 1} of {dropping.total}
          <span className="upload-progress">
            <span
              className="upload-progress-bar"
              style={{ width: `${Math.round(dropping.fraction * 100)}%` }}
            />
          </span>
        </div>
      ) : null}

      {uploading ? (
        <UploadDialog
          folderId={folderId}
          space={uploadSpace}
          accountDefaultMarking={defaultMarking}
          onClose={() => setUploading(false)}
          onUploaded={(result) => {
            setUploading(false);
            navigate(`/d/${result.docId}`);
          }}
        />
      ) : null}

      {revisingDoc ? (
        <UploadVersionDialog
          docId={revisingDoc.docId}
          title={revisingDoc.title}
          headVersion={revisingDoc.currentVersion}
          // Only `true` is trust (SPEC §6c, ADR 0021).
          trusted={revisingDoc.trusted === true}
          draftBy={revisingDoc.draft?.updatedByEmail ?? null}
          onClose={() => setRevising(null)}
          onPublished={(result) => {
            setRevising(null);
            toast.show(versionUploadMessage(result), {
              label: "Open",
              onSelect: () => navigate(`/d/${result.docId}`),
            });
          }}
        />
      ) : null}

      {agentFor ? <AgentPicker controls={agent} handoff={agentFor} onClose={() => setAgentFor(null)} /> : null}
      {renamingDoc ? (
        <RenameDialog
          docId={renamingDoc.docId}
          title={renamingDoc.title}
          address={addressOf(renamingDoc)}
          owner={renamingDoc.ownerEmail === emailLower}
          builtIn={isBuiltIn(renamingDoc.folderId)}
          {...renameFileProps(renamingDoc, emailLower)}
          onClose={() => setRenaming(null)}
        />
      ) : null}

      {forkOf ? (
        <ForkDialog
          title={forkOf.title}
          kind={kindOf(forkOf)}
          // A copy is its maker's, so never into Built in, which everyone reads (SPEC §26).
          folders={folders.filter((f) => !isBuiltIn(f.folderId))}
          // The folder being looked at, unless what a search found belongs in another space.
          fromFolderId={kindOf(forkOf) === spaceKind && !builtInHere ? folderId : null}
          onFork={(choice) =>
            forkDoc(forkOf.docId, choice).then((fork) => {
              setForkOf(null);
              navigate(`/d/${fork.docId}`);
            })
          }
          onClose={() => setForkOf(null)}
        />
      ) : null}

      {sharing ? (
        <SharePanel
          target={sharing.target}
          teams={teams}
          isOwner={sharing.manages}
          me={emailLower ?? undefined}
          visibility={sharing.visibility}
          filed={sharing.filed}
          github={sharing.github}
          syncWarning={sharing.syncWarning}
          onClose={() => setSharing(null)}
          onChanged={() => {}}
        />
      ) : null}

      {using ? (
        <UsePanel
          target={using}
          folders={folders}
          fromFolderId={putIn ?? (spaceKind === "document" ? folderId : null)}
          onClose={() => setUsing(null)}
        />
      ) : null}

      {designing && folderById.get(designing) ? (
        <FolderDesignDialog
          folder={folderById.get(designing)!}
          folders={folders}
          docs={docs}
          me={me}
          onClose={() => setDesigning(null)}
        />
      ) : null}

      {/* Hidden while Share is open on a folder it asked to be made public,
          and back where it was once Share closes. */}
      {github && !sharing && folderById.get(github.folderId) ? (
        <GitHubDialog
          folder={folderById.get(github.folderId)!}
          folders={folders}
          me={me}
          builtIn={builtIn}
          start={github.start}
          web={githubWeb}
          onShare={(target, carryOn) => {
            setGithub({ folderId: github.folderId, start: carryOn });
            shareFolder(target);
          }}
          onShareFolder={shareFolder}
          onClose={() => setGithub(null)}
        />
      ) : null}

      {templating ? (
        <MakeTemplateDialog
          doc={{ id: templating.docId, title: templating.title }}
          folders={folders}
          onClose={() => setTemplating(null)}
        />
      ) : null}

      {moving ? (
        <MoveDialog
          kind={moving.kind}
          id={moving.id}
          title={moving.title}
          currentFolderId={moving.folderId}
          space={moving.space}
          folders={folders}
          filing={Boolean(moving.filing)}
          ownerName={moving.filing?.ownerName}
          doc={moving.doc}
          upTo={moving.filing?.upTo ?? null}
          me={me}
          onClose={() => setMoving(null)}
          onMoved={(target) => {
            setMoving(null);
            // A filing says where it went itself; a move says who its folder lets in.
            if (!moving.filing) sayWhoCanReadNow(moving.kind, moving.title, target);
          }}
        />
      ) : null}
    </div>
  );
}
