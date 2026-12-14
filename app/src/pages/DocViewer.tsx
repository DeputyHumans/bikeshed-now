// SPDX-License-Identifier: Apache-2.0
// The document viewer: composition only (SPEC §6, §6a, §6c, §16, §17).

import { TryDesignDialog } from "../components/TryDesignDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { useAuth } from "../auth";
import { signingInLabel } from "../components/AddressNotice";
import { logEvent } from "../analytics";
import { createAnnotation, formatRelative, listAnnotations, listMyFolders, listMyTeams } from "../firestore";
import { describeAnchorFromRange, describeAnchorFromSelection } from "../annotation/anchor";
import { applySuggestion, resolveSuggestion, trimToText } from "../annotation/exact";
import { Sidebar } from "../annotation/Sidebar";
import { commitVersion, publishSaved, UnresolvedCommentsError, StaleVersionError } from "../edit";
import { downloadEntry, downloadSource, downloadZip } from "../export/html";
import { incompletePrintMessage, printDoc } from "../export/pdf";
import { MARKING_OFF } from "../export/labels";
import { useCoarsePointer, useIsCondensed, useIsSingleColumn } from "../hooks/useMediaQuery";

import { useDocument, type Arrival } from "../viewer/useDocument";
import { useFollowAddress } from "../viewer/resolve";
import { useDocumentTitle } from "../viewer/useDocumentTitle";
import { useDocFrame } from "../viewer/useDocFrame";
import { clearPendingComment, readPendingComment, savePendingComment, type PendingComment } from "../viewer/pendingComment";
import { useAnnotationLayer } from "../viewer/useAnnotationLayer";
import { useChromeAutoHide } from "../viewer/useChromeAutoHide";
import { useInlineEditor } from "../viewer/useInlineEditor";
import { useSharedDocument } from "../viewer/useSharedDocument";
import { useEditSession } from "../viewer/useEditSession";
import { refusesListeners } from "../viewer/frameWatch";
import { useDocTrust } from "../viewer/useDocTrust";
import { usePresenting } from "../viewer/usePresenting";
import { useCommentsOpen } from "../viewer/useCommentsOpen";
import { useDeck } from "../viewer/useDeck";
import { useTarget, type TargetNotice, type ThreadsState } from "../viewer/useTarget";
import { copyText, slideTarget, targetForNode, targetUrl, type Target } from "../viewer/target";
import { useFrameFit } from "../viewer/useFrameFit";
import { useThumbCapture } from "../viewer/useThumbCapture";
import { captureNeeds, storedSlideImages } from "../thumbs";
import { isExpired } from "../expiry";
import { isTrashed } from "../trash";
import { moveToTrash, restoreFromTrash } from "../trashActions";
import { useReadingSession } from "../viewer/useReadingSession";
import { usePeerPresence } from "../viewer/usePeerPresence";
import { useLiveSync } from "../viewer/useLiveSync";
import { useFork, useLineage } from "../viewer/useFork";
import { usePrinting } from "../viewer/usePrinting";
import { useVersionDrop } from "../viewer/useVersionDrop";
import { useExplorer } from "../viewer/explorer";
import { useClaimHome } from "../viewer/homeLink";
import { homeFrom } from "../workspace/tree";
import { itemKind } from "../workspace/spaces";
import { builtInFolders, usePlatform, viewerTrail } from "../workspace/platform";
import { useRailPeople } from "../viewer/railPeople";
import { othersMenuEntry, useOthersShown } from "../viewer/othersShown";
import { notesMenuEntry, useNotesShown } from "../viewer/notesShown";
import { speakerNotesIn } from "../viewer/notes";
import { useSpeakerNotes } from "../viewer/useSpeakerNotes";
import { nameFromEmail, personName, shortName, usePeople } from "../people";
import { baseFilesOf, combine, type Pick } from "../bundleInput";
import { contentBase, readingSandboxed, readsDraft, type FrameMode } from "../viewer/frameMode";

import { EditToolbar } from "../wysiwyg/EditToolbar";
import { ViewerToolbar } from "../components/ViewerToolbar";
import { ViewerBanners } from "../components/ViewerBanners";
import { useLeftBehindBanner } from "../viewer/useLeftBehind";
import { useDocGitHubEntries } from "../viewer/githubEntries";
import { useSyncNotice } from "../viewer/useSyncNotice";
import { asksSyncedLinks, carriesMarker, githubAnchorsOf, useSyncedLinks } from "../viewer/useSyncedLinks";
import { SelectionFab } from "../components/SelectionFab";
import { SuggestPopover, popoverPosition, type PopoverPosition } from "../components/SuggestPopover";
import { acceptSuggestion, claimSuggestion, rejectSuggestion, releaseSuggestion, suggestEdit } from "../suggestions";
import { ReviewBar } from "../components/ReviewBar";
import {
  acceptInSession,
  followingSuggestion,
  passEndNotice,
  publishBlockedReason,
  useSuggestionReview,
} from "../viewer/useSuggestionReview";
import { usePrefersReducedMotion } from "../hooks/useMediaQuery";
import { SlidePanel } from "../components/SlidePanel";
import { SlideOverview } from "../components/SlideOverview";
import { SharePanel } from "../components/SharePanel";
import { TrustDialog } from "../components/TrustDialog";
import { MarkingDialog } from "../components/MarkingDialog";
import { StatsPanel } from "../components/StatsPanel";
import { DetailsPanel } from "../components/DetailsPanel";
import { readingMinutes, wordsOf } from "../readingTime";
import { ForksPanel } from "../components/ForksPanel";
import { ForkDialog } from "../components/ForkDialog";
import { RenameDialog } from "../components/RenameDialog";
import { ImageExportDialog } from "../components/ImageExportDialog";
import { scanArtboards } from "../viewer/artboards";
import { UploadVersionDialog, versionUploadMessage } from "../components/UploadVersionDialog";
import { Icon } from "../components/Icon";
import { Loading } from "../components/Spinner";
import { NotHere } from "../components/NotHere";
import { useToast } from "../components/Toast";
import { visibilityStateOf } from "../visibility";
import { agentHandoff, handoffRole } from "../agent/handoff";
import type { Handoff } from "../agent/send";
import { UsePanel } from "../components/UsePanel";
import { UseDesignDialog } from "../components/UseDesignDialog";
import { useFirstPublishNotice } from "../viewer/firstPublish";
import { itemAudience, renameFileProps, repoOf, rootOf } from "../workspace/sync";
import { signUpFor, useIntents } from "../viewer/intents";
import { MakeTemplateDialog } from "../components/MakeTemplateDialog";
import { DesignDialog } from "../components/DesignDialog";
import { AgentsPanel } from "../components/AgentsPanel";
import { SourceEditor } from "../components/SourceEditor";
import { firstPublishWords, folderDesign, readership, USE_DESIGN_INTENT, USE_INTENT, type DesignRef } from "../templates";
import {
  designUpdatedWords,
  offersDesign,
  offersInstructions,
  offersRestyle,
  offersUseDesign,
  reviewHeld,
  sourceTabs,
  wearsDesign,
  type SourcePath,
} from "../designs";
import { useBinding, useDesignDay, useMadeFrom } from "../viewer/useTemplateFacts";
import type { MenuEntry } from "../components/Menu";
import type { Anchor, Annotation, FolderMeta, TeamMeta } from "../types";
import { canSuggestDoc, isApprover, isDocEditor as isDocEditorOf, offersRename, offersSuggest, offersVersionUpload } from "../roles";

/**
 * This file is COMPOSITION. Every decision lives in a hook in `viewer/`, and
 * what remains here is which hooks exist and what they are wired to.
 *
 * The declaration order below is load-bearing, not stylistic. Every hook that
 * puts something INTO the document must be declared before `useInlineEditor`.
 * Within one component, effect cleanups run in declaration order before any
 * setup, so their cleanups have already run by the time the editor attaches.
 *
 * Today that is two of them, and both matter:
 *   `useAnnotationLayer`  strips every highlight and the injected stylesheet
 *   `usePeerPresence`     removes the peer overlay and its stylesheet
 *
 * Presence was originally declared AFTER the editor, and its overlay reached
 * edit mode in a real browser: its cleanup ran after the editor's setup, so the
 * peer layer was still in the document the editor attached to.
 *
 * What actually prevents that now is leg 1 — `usePeerPresence` does not create
 * the overlay at all while this reader is editing, so there is nothing to tear
 * down and the ordering cannot matter. This order is the belt to that braces,
 * kept because the next hook to inject something will be written by somebody
 * reading this list rather than that guard.
 *
 * This is leg 2 of the four defences that keep decoration out of published
 * bytes; legs 1, 3 and 4 are in the hooks and the serializer.
 *
 * `useDeck` is deliberately NOT in that list. It scrolls the document and
 * measures it and writes nothing to it, so it has no cleanup the editor could
 * race. If it ever injects a node, a class or an attribute, it moves above
 * `useInlineEditor` and into `viewer/invariant.test.tsx`'s harness. The same
 * holds for `useThumbCapture`, which reads the document to build previews and
 * renders them in a frame of its own.
 *
 * Nor is `useVersionDrop`. It listens to the document for a file dragged into
 * it and writes nothing there: the target it raises is the page's, over the
 * frame, never in it.
 *
 * Nor is `useChromeAutoHide`, which reads the document's scroll, size and selection
 * and sets an attribute on the parent's `.viewer`.
 *
 * Nor is `useTarget`, which takes the reader to a place — a thread's passage, on
 * whichever slide holds it — by scrolling the frame and paging the deck. It is
 * declared after `useDeck` because it pages the deck, and writes nothing to the
 * document.
 *
 * Nor is `useSyncedLinks`, which reads a synced page's links and asks the
 * server where they go. What it answers reaches the document only through
 * `useAnnotationLayer`, which it is declared before, and whose cleanup puts
 * every author's href, target and rel back.
 */

type Dialog =
  | null
  | "share"
  | "trust"
  | "marking"
  | "stats"
  | "details"
  | "forks"
  | "image"
  | "upload-version"
  | "use"
  | "make-template"
  | "design"
  | "try-design"
  | "use-design"
  | "agents"
  | "source"
  | "rename";

export function DocViewer({
  docId,
  address: reachedAt,
  arrival,
  onAddress,
}: {
  /** Its permanent id, which everything here keys on (viewer/resolve.ts). */
  docId: string;
  /** Its address now, as the route found it, until the record or projection says. */
  address: string;
  /** What the route learned on its way here, so nothing is asked twice. */
  arrival?: Arrival;
  /** The document is at another address now: the bar moves there. */
  onAddress?: (address: string) => void;
}) {
  const { versionId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // Only for the part after `#`, which names a place in the document (SPEC §6e).
  const { hash: routeHash } = useLocation();
  const toast = useToast();
  const { user, emailLower, gate, movingTo } = useAuth();
  const singleColumn = useIsSingleColumn();
  const condensed = useIsCondensed();
  // Touch: the selection controls and the suggestion form dock at the bottom (SelectionFab).
  const coarsePointer = useCoarsePointer();
  const signedIn = gate === "ready" && Boolean(user);
  const linkKey = params.get("k") ?? "";

  const doc = useDocument(
    docId,
    versionId,
    {
      k: linkKey,
      uid: signedIn && user ? user.uid : null,
      settled: gate !== "loading",
    },
    arrival,
  );
  // What is copied or sent out names its address now; links inside the app keep the id (ADR 0048).
  const address = doc.address ?? reachedAt;
  useFollowAddress(doc.meta, onAddress);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [annotationsUnreadable, setAnnotationsUnreadable] = useState(false);
  // Which version's threads have answered, so a link to a thread waits for them.
  const [threadsLanded, setThreadsLanded] = useState<string | null>(null);
  const [teams, setTeams] = useState<TeamMeta[]>([]);
  // For the breadcrumb and the wordmark. An anonymous reader of a public
  // document has no folders and gets a trail of one, which is correct:
  // its space's root is still where the workspace is if they sign in.
  const [folders, setFolders] = useState<FolderMeta[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  // A file dropped onto the document, waiting in the upload dialog.
  const [droppedPick, setDroppedPick] = useState<Pick | null>(null);
  const currentLiveEpoch = doc.meta?.liveEpoch ?? doc.publicDoc?.liveEpoch ?? "initial";
  const { origin: editingOrigin, error: editOpenError, setEditing: setWantsEdit, reloadEditing } = useEditSession(docId, doc.currentVersion);
  const wantsEdit = editingOrigin !== null;
  // Both wait on the server with nothing else on screen changing, and both
  // would act twice on a second press.
  const [commenting, setCommenting] = useState(false);
  const [committing, setCommitting] = useState(false);
  // Collapsed until the first snapshot says there is a thread to read.
  const {
    open: commentsOpen,
    setOpen: setCommentsOpen,
    settle: settleComments,
  } = useCommentsOpen(docId);
  const [pane, setPane] = useState<"doc" | "comments">("doc");
  const { presenting, start: startPresenting, stop: stopPresenting } = usePresenting();
  // Comments and others' activity over the document, for this tab: hidden by
  // the reader's switch, and never drawn over a deck being presented (SPEC §6, §16).
  const [othersShown, setOthersShown] = useOthersShown();
  const othersDrawn = othersShown && !presenting;
  // Speaker notes, for this tab: shown until the reader hides them, never
  // while presenting, never in print (SPEC §6).
  const [notesShown, setNotesShown] = useNotesShown();
  // Beside the document, above this component (viewer/explorer.tsx); told when to step aside.
  const explorer = useExplorer();
  // Closed to start with in one column, where it is a drawer over the slide it lists.
  const [railOpen, setRailOpen] = useState(!singleColumn);
  const [pendingComment, setPendingComment] = useState<PendingComment | null>(() => readPendingComment(docId));
  // The suggestion being written: what it quotes, and where its form floats.
  const [suggesting, setSuggesting] = useState<{ version: string; anchor: Anchor; position: PopoverPosition } | null>(null);
  // The approver's review pass, and which suggestion it is on (SPEC §22).
  const [review, setReview] = useState<{ currentId: string | null } | null>(null);
  const [deciding, setDeciding] = useState(false);
  const reduceMotion = usePrefersReducedMotion();

  const isOwner = doc.meta?.ownerEmail === emailLower;
  // Shared with them by name, team or folder: who opens Share as a member, never a link holder or an open editor (SPEC §2).
  const isMember = Boolean(emailLower && doc.meta?.members?.includes(emailLower));
  const isDocEditor = isDocEditorOf(doc.meta, emailLower);
  // Open editing widens WHO, never to anyone: a signed-in account is still
  // required, on every document, whatever its owner chose.
  const headVersion = doc.meta?.currentVersion ?? doc.publicDoc?.currentVersion ?? "";
  const isCurrent = Boolean(headVersion) && doc.currentVersion === headVersion;
  // A reader who came through a folder's link or public level reads, and
  // nothing else: the rules hold no grant for them, so no thread, no presence
  // and no edit is theirs, signed in or not (SPEC §17 "A folder's reach").
  const throughFolder = !doc.meta && doc.publicDoc?.viaFolder === true;
  // In the Trash only its owner reads it, and nobody writes it, until it is
  // restored: expiry's rule, which the server applies to both (SPEC §4).
  const trashed = isTrashed(doc.meta);
  const frozen = trashed || isExpired(doc.meta?.expiresAt);
  const canWrite = isCurrent && !frozen && !throughFolder;
  const canEdit = canWrite && (isDocEditor || (signedIn && doc.publicEdit));
  // The real editor set, as the server asks of an upload (SPEC §2).
  const offersUpload = canWrite && offersVersionUpload(doc.meta, emailLower);
  // The same set names it: the title is a button, and ⋮ holds Rename… (SPEC §13).
  const mayRename = signedIn && offersRename(doc.meta, emailLower);

  // Its space, and for a copy made from a template, that it is not published
  // yet: its owner's alone, with no sharing, no fork and no comments until
  // its first publish makes version 1 (SPEC §26). A reader who is not a
  // member reads its kind on the projection they read, as a member does on
  // the record.
  const kind = itemKind(doc.meta, doc.publicDoc);
  const isTemplate = kind === "template";
  const unpublished = Boolean(doc.meta?.unpublished);
  // The trail starts in its own space and runs through its folder (SPEC §13,
  // §26). A reader who is not a member of a template or design system learns
  // its folder from the platform listing, which is where Built in is for
  // everyone but its keepers; a document is never built in, so is never asked.
  const { platform } = usePlatform(kind !== "document" && !doc.meta && Boolean(doc.publicDoc));
  const trail = useMemo(
    () => viewerTrail({ docId, record: doc.meta, projection: doc.publicDoc, folders, platform }),
    [docId, doc.meta, doc.publicDoc, folders, platform],
  );
  // The wordmark, in the header or the phone's toolbar, leads to where this
  // document is filed while it is open, and to Recent again once it is left.
  // A built-in's reader who is no member is led to its Built in folder.
  const listedIn = !doc.meta && trail.folderId && platform.folders.some((f) => f.folderId === trail.folderId) ? trail.folderId : null;
  useClaimHome(homeFrom(doc.meta, folders, signedIn ? emailLower : null, listedIn));
  const handoff = useMemo<Handoff>(
    () => ({
      text: () =>
        agentHandoff({
          origin: window.location.origin,
          item: { id: docId, address, title: doc.title, kind, version: unpublished ? null : doc.currentVersion, linkKey },
          role: signedIn ? handoffRole(doc.meta, emailLower) : "reader",
        }),
      keyed: Boolean(linkKey),
    }),
    [docId, address, doc.title, doc.meta, kind, unpublished, doc.currentVersion, linkKey, signedIn, emailLower],
  );
  // Use goes through sign-up when signed out, and comes back to the panel, as Fork does.
  const useThisTemplate = useCallback(() => {
    if (signedIn) setDialog("use");
    else navigate(signUpFor(docId, USE_INTENT, linkKey));
  }, [signedIn, linkKey, docId, navigate]);
  // A design system's page, for every reader: choose a template to wear it,
  // and signed out, sign up first and come back to that, by its own intent (SPEC §25).
  const useThisDesign = useCallback(() => {
    if (signedIn) setDialog("use-design");
    else navigate(signUpFor(docId, USE_DESIGN_INTENT, linkKey));
  }, [signedIn, linkKey, docId, navigate]);
  // Finished once the document is resolved as this account, and taken out of
  // the address first, so a reload does none twice: Use or Use this design
  // system after signing up, and the editor on a copy just made from a template.
  useIntents(params, setParams, signedIn && Boolean(user) && doc.resolvedFor === user?.uid && Boolean(doc.currentVersion), {
    [USE_INTENT]: () => setDialog("use"),
    [USE_DESIGN_INTENT]: () => setDialog("use-design"),
    edit: () => {
      if (canEdit) void setWantsEdit(true);
    },
  });

  // Who reads a copy once it is published: its folder's readers, as filing anything there shares it.
  const filedIn = doc.meta?.folderId ? folders.find((f) => f.folderId === doc.meta?.folderId) : undefined;
  const filedRoot = rootOf(filedIn?.sync, folders);
  const firstPublish = unpublished ? firstPublishWords(filedIn, emailLower, filedRoot) : undefined;
  // Where it stands with GitHub: a chip for every reader, with its fact. In the viewer a version
  // still on its way reads Syncing. Only the people who can fix it are told how (SPEC §27).
  const { chip: syncChip, banner: syncBannerShown } = useSyncNotice(doc.meta, trail.folders, emailLower, user?.uid);
  // A version brought in from GitHub that replaced one with open comments: they stay where they were made.
  const leftBehind = useLeftBehindBanner(doc.versions, doc.currentVersion, docId, linkKey);
  const openShare = useCallback(() => setDialog("share"), []);
  /** Said once it is out: who can read it, and its status, which opens Share. */
  const announceFirstPublish = useFirstPublishNotice(filedIn, emailLower, openShare, filedRoot);

  // The member record, or the projection a public or link reader gets: either
  // says whether this is a fork, and neither says of what (SPEC §21).
  const forked = doc.meta?.forked ?? doc.publicDoc?.forked ?? false;
  // A reader on an old version forks THAT one: what they see is what they get.
  const forkVersion =
    doc.currentVersion && headVersion && doc.currentVersion !== headVersion
      ? doc.currentVersion
      : undefined;
  const { fork, forking, asking: askingFork, cancel: cancelFork, confirm: confirmFork } = useFork(docId, {
    versionId: forkVersion,
    linkKey,
    uid: signedIn && user ? user.uid : null,
    resolvedFor: doc.resolvedFor,
  });
  const lineage = useLineage(docId, {
    linkKey,
    ready: signedIn && Boolean(user) && doc.resolvedFor === user?.uid,
    auto: forked,
  });

  const trust = useDocTrust({
    docId,
    uid: user?.uid ?? null,
    doc: null,
    epoch: 0,
    docTrusted: doc.trusted,
    emailLower,
  });

  const mode: FrameMode = useMemo(() => {
    if (editingOrigin && canEdit) {
      return { kind: "editing", baseVersion: editingOrigin.baseVersion, liveEpoch: editingOrigin.liveEpoch, draftRevision: editingOrigin.draftRevision };
    }
    const draft = readsDraft({
      hasDraft: Boolean(doc.meta?.draft),
      canEdit,
      shownVersion: doc.currentVersion,
      headVersion,
    });
    // A draft's script never runs, trusted or not: any editor may have written
    // it, and the server serves it locked anyway (ADR 0021). Nor does an older
    // version's: trust is for the head, the one somebody vouched for, and the
    // server refuses to run any other (SPEC §6c).
    const sandboxed = readingSandboxed({ draft, trusted: trust.trusted, shownVersion: doc.currentVersion, headVersion });
    return { kind: "reading", versionId: doc.currentVersion, draft, sandboxed };
  }, [editingOrigin, doc.currentVersion, doc.meta?.draft, canEdit, headVersion, trust.trusted]);
  /** A draft never runs its script, so trusting it would change nothing to offer. */
  const showsDraft = mode.kind === "reading" && mode.draft;

  const frame = useDocFrame({
    mode,
    docId,
    entry: editingOrigin?.entry ?? doc.entry,
    trustToken: trust.trustToken,
    linkToken: linkKey || undefined,
    // Editing is always sandboxed, so no answer could change how it loads.
    hold: mode.kind === "reading" && !trust.settled,
  });

  // Re-derived against the live document, so the trust prompt can ask "does it
  // actually contain scripts" rather than guessing.
  const liveTrust = useDocTrust({
    docId,
    uid: user?.uid ?? null,
    doc: frame.doc,
    epoch: frame.epoch,
    docTrusted: doc.trusted,
    emailLower,
  });

  // What it wears, told to its owner and editors (SPEC §25, §26): asked when
  // the page links a design's stylesheet, which every page wearing one does,
  // and when Details or Design… opens, which say what it wears either way.
  // Reads the document and writes nothing to it.
  const pageWearsDesign = useMemo(() => wearsDesign(frame.doc), [frame.doc, frame.epoch]);
  // Raised by a restyle that made no version: what it wears may still have moved to its design's latest (SPEC §25).
  const [bindingRevision, setBindingRevision] = useState(0);
  const binding = useBinding(
    docId,
    signedIn && isDocEditor && kind !== "design" && (pageWearsDesign || dialog === "details" || dialog === "design"),
    headVersion,
    bindingRevision,
  );
  const madeFrom = useMadeFrom(binding?.template, dialog === "details" && isOwner);
  const [designStart, setDesignStart] = useState<DesignRef | undefined>(undefined);
  // The source editor's first file: a design's DESIGN.md from Edit, anyone's AGENTS.md from its panel.
  const [sourceStart, setSourceStart] = useState<SourcePath>("AGENTS.md");
  const openSource = useCallback((path: SourcePath) => {
    setSourceStart(path);
    setDialog("source");
  }, []);

  // Who may propose an edit here, and on what (SPEC §22).
  const canSuggest = offersSuggest({
    signedIn,
    maySuggest: canSuggestDoc(doc.meta, emailLower, canEdit),
    mode,
    shownVersion: doc.currentVersion,
    headVersion,
    expired: frozen,
  });

  // The draft is on screen, and nothing inside the frame can say so: an
  // editor's reading view would otherwise be indistinguishable from the
  // published version its label names (SPEC §6a).
  const draftRecord = doc.meta?.draft;
  const draftOnScreen =
    mode.kind === "reading" && mode.draft && draftRecord
      ? (() => {
          const relative = formatRelative(draftRecord.updatedAt);
          return {
            byEmail: draftRecord.updatedByEmail,
            byYou: draftRecord.updatedByEmail?.toLowerCase() === emailLower,
            when:
              relative === "never" ? "" : /ago$|^just now$/.test(relative) ? relative : `on ${relative}`,
            version: doc.currentVersion,
          };
        })()
      : null;
  // How long the version on screen is, for the chip and Details alike.
  const shownWords = wordsOf(doc.currentVersion, { version: doc.version, latest: doc.meta?.latest, mirror: doc.publicDoc });

  // A form for a frame that has since reloaded, or gone into edit mode,
  // quotes a document that is no longer the one on screen.
  useEffect(() => setSuggesting(null), [mode.kind, frame.epoch]);

  // In one column the comments pane hides the frame, and iOS goes on drawing the
  // frame's selection and its handles over whatever is there instead. A comment has
  // measured its passage by now, and anyone else can select again.
  useEffect(() => {
    if (singleColumn && pane === "comments") frame.doc?.getSelection()?.removeAllRanges();
  }, [singleColumn, pane, frame.doc]);

  // Where a synced page's relative links go for this reader (SPEC §27): asked
  // once per load, by a signed-in reader of a document with a marker, while
  // reading. Reads the document and writes nothing to it. A synced Markdown
  // page's GitHub-style anchors reach their headings for every reader,
  // whether or not the server has answered; a synced HTML page's fragments
  // are its own, and a document with no marker reads its links as it always
  // did. Whether it is Markdown comes with its version, which may arrive after
  // the frame: until then an arrival at an anchor no element has waits.
  const synced = carriesMarker(doc.meta?.sync);
  const githubAnchors = githubAnchorsOf({ sync: doc.meta?.sync, format: doc.format, formatSettled: doc.formatSettled });
  const syncedLinkTo = useSyncedLinks({
    enabled: asksSyncedLinks({ signedIn, sync: doc.meta?.sync, mode }),
    account: user?.uid ?? null,
    docId,
    version: mode.kind === "reading" && !mode.draft ? mode.versionId : null,
    doc: frame.doc,
    epoch: frame.epoch,
  });

  // DECLARATION ORDER MATTERS. See the note at the top of this file.
  const annotationLayer = useAnnotationLayer({
    mode,
    doc: frame.doc,
    epoch: frame.epoch,
    annotations,
    selectedId,
    onSelect: (id: string) => {
      setSelectedId(id);
      setCommentsOpen(true);
      setPane("comments");
    },
    shown: othersDrawn,
    blinkSelected: !othersShown && !presenting,
    links: synced ? { resolve: syncedLinkTo, go: navigate, githubAnchors: githubAnchors === true } : undefined,
  });

  const presence = usePeerPresence({
    docId,
    uid: user?.uid ?? null,
    emailLower,
    // Short, and steady for the session: a change rejoins presence. Readers
    // look up the profile by uid first, so a name chosen on Account still wins.
    displayName: user?.displayName ? shortName(user.displayName) : nameFromEmail(emailLower),
    doc: frame.doc,
    epoch: frame.epoch,
    mode: mode.kind === "editing" ? "edit" : "view",
    liveEpoch: mode.kind === "editing" ? mode.liveEpoch : currentLiveEpoch,
    enabled: signedIn && !throughFolder,
    overlayShown: othersDrawn,
  });

  // A stylesheet in the frame that hides speaker notes, adopted or marked as
  // ours; nothing at all while editing. Before the editor, like the rest.
  useSpeakerNotes({ doc: frame.doc, epoch: frame.epoch, hidden: !notesShown || presenting, editing: mode.kind === "editing" });
  const notesCount = useMemo(() => speakerNotesIn(frame.doc), [frame.doc, frame.epoch]);

  // Their names, for the upload dialog's "has it open in the editor". Reads
  // nothing from the document and puts nothing in it.
  usePeople(presence.peers.map((peer) => ({ uid: peer.uid, email: peer.email })));

  // Between the annotation layer and the editor, deliberately: cleanups run in
  // declaration order, so highlights are stripped before the shared document is
  // seeded from this DOM. Decoration reaching the CRDT does not contaminate one
  // save, it lands in every peer's copy.
  //
  // A member, or anyone on a PUBLIC open-editing document, shares the live log.
  // An unlisted document's link holder cannot — the realtime rules cannot see
  // a key — so they edit alone and publish through /draft (SPEC §16).
  // A public folder's reader is told "public" and still shares nothing live:
  // the realtime `*` key is the document's own level's alone.
  const shareLive =
    signedIn && !throughFolder && (Boolean(doc.meta) || doc.publicDoc?.visibility === "public");
  const remoteChanged = useRef<(() => void) | null>(null);
  // Where the frame delivers no `input` (viewer/frameWatch.ts), the shared
  // binding is what tells the editor this person typed: declared before the
  // editor, so it reaches it through a ref.
  const noteEdit = useRef<(() => void) | null>(null);
  const shared = useSharedDocument({
    mode,
    doc: frame.doc,
    epoch: frame.epoch,
    docId,
    enabled: shareLive,
    liveEpoch: mode.kind === "editing" ? mode.liveEpoch : currentLiveEpoch,
    expectedCausal: editingOrigin?.causal,
    onRemote: () => remoteChanged.current?.(),
    onLocalChange: () => {
      if (refusesListeners(frame.doc)) noteEdit.current?.();
    },
  });

  const editor = useInlineEditor({
    mode,
    doc: frame.doc,
    epoch: frame.epoch,
    docId,
    authoredAssets: frame.authoredAssets,
    ready: !shareLive || shared.bound,
    causalStamp: shared.causalStamp,
    flushShared: shared.flush,
    onStale: () => toast.error("Somebody published a newer version. Reload to continue."),
    sharedBound: shared.bound,
    markdown: doc.format === "markdown",
  });
  noteEdit.current = editor.markChanged;

  remoteChanged.current = editor.markChanged;

  // AFTER the editor, deliberately, and unlike every hook above it: this one
  // edits rather than decorates, in the session the editor owns, and marks its
  // target without a node or an attribute (see useSuggestionReview).
  const pendingSuggestions = useMemo(
    () => annotations.filter((a) => a.suggestion?.state === "pending"),
    [annotations],
  );
  // Whether the editing session is bound. An edit made before it is lost when
  // it binds, and a review mark made before it vanishes with the nodes binding
  // replaces; alone, there is nothing to wait for.
  const reviewReady = mode.kind === "editing" && (!shareLive || shared.bound);
  const reviewLayer = useSuggestionReview({
    mode,
    doc: frame.doc,
    epoch: frame.epoch,
    active: review !== null,
    pending: pendingSuggestions,
    currentId: review?.currentId ?? null,
    ready: reviewReady,
    reduceMotion,
  });
  // What the comments panel calls stale while editing: the draft's verdict,
  // not the last one the reading view drew.
  const reviewStale = useMemo(() => [...reviewLayer.stale], [reviewLayer.stale]);

  // What a review holds back a restyle or a saved file with, in words, from the threads on screen (SPEC §25).
  const held = reviewHeld(annotations.filter((a) => !a.resolved).length, pendingSuggestions.length);
  // A newer version of the design it wears, offered to its owner and editors
  // as a restyle while they read the version a restyle would be made from.
  const worn = binding?.design;
  const designUpdated = offersRestyle({ design: worn, editor: isDocEditor, canWrite, unpublished, reading: mode.kind === "reading" });
  const designDay = useDesignDay(worn?.id ?? null, designUpdated && !worn?.note);

  const live = useLiveSync({
    meta: doc.meta,
    shownVersion: doc.currentVersion,
    emailLower,
    isEditing: mode.kind === "editing",
    liveEditorEmails: shared.state === "shared" ? presence.peers.filter((peer) => peer.mode === "edit").map((peer) => peer.email) : [],
    showsDraft: mode.kind === "reading" && mode.draft,
    hold: suggesting !== null || commenting,
    onPeerSavedDraft: frame.reload,
  });

  // A link to a thread (SPEC §6e): whether this reader's threads can be looked
  // in yet, and if they never can, why. A folder's link shows no comments.
  const threads: ThreadsState = throughFolder
    ? { ready: true, refused: "comment-folder-link" }
    : gate === "loading" || !doc.currentVersion || threadsLanded !== doc.currentVersion
      ? { ready: false }
      : annotationsUnreadable
        ? { ready: true, refused: signedIn ? "comment-unreadable" : "comment-sign-in" }
        : { ready: true };
  // A resolved thread a link opened, which the panel shows though resolved
  // threads are hidden until asked for.
  const [linkedResolved, setLinkedResolved] = useState<string | null>(null);
  const openThread = useCallback(
    (threadId: string) => {
      setLinkedResolved(annotations.find((a) => a.annId === threadId)?.resolved ? threadId : null);
      setSelectedId(threadId);
      setCommentsOpen(true);
      setPane("comments");
    },
    [annotations, setCommentsOpen],
  );
  // Read when the notice is said, so the callback does not change with every presence update.
  const followedName = useRef<string | null>(null);
  followedName.current = presence.followed
    ? personName({ uid: presence.followed.uid, email: presence.followed.email, known: presence.followed.name })
    : null;
  const sayNotice = useCallback(
    (notice: TargetNotice) => {
      if (notice === "follow-unshared") {
        // Most often a tab left open from before slides were shared (SPEC §16).
        const who = followedName.current;
        toast.show(`${who ? `${who}'s` : "Their"} tab isn't sharing which slide they're on. Ask them to reload the page.`);
      } else if (notice === "comment-missing") toast.show("That comment isn't on this version of the document.");
      else if (notice === "comment-folder-link") toast.show("Comments aren't shown to readers of a folder's link.");
      else if (notice === "comment-unreadable") toast.show("The comments on this document aren't shared with you.");
      else {
        toast.show("Sign in to see this comment.", {
          label: "Sign in",
          onSelect: () => {
            // Back to this exact place, the comment included.
            const { pathname, search, hash } = window.location;
            navigate(`/signup?next=${encodeURIComponent(`${pathname}${search}${hash}`)}`);
          },
        });
      }
    },
    [toast, navigate],
  );
  /** Copy a link to a place, on the document's address now, with the version and key the reader is on (SPEC §6e). */
  const copyLinkTo = useCallback(
    async (target: Target) => {
      const url = targetUrl(window.location, target, {
        address,
        versionId,
        ...(target.kind === "comment" ? { threadVersion: doc.currentVersion } : {}),
      });
      if (await copyText(url)) toast.show("Link copied");
      else toast.error(`Couldn't copy the link. Here it is: ${url}`);
    },
    [address, versionId, doc.currentVersion, toast],
  );

  const deck = useDeck({
    doc: frame.doc,
    epoch: frame.epoch,
    // A dialog or the editor owns the keyboard while it is up: paging the deck
    // underneath the share dialog is somebody losing their place.
    keysEnabled: dialog === null && mode.kind === "reading",
    // A move of the reader's own lets go of a follow, or the next update of
    // the person they follow would pull them back (SPEC §16).
    onReaderMove: presence.release,
  });

  // Who else is on which slide, for the rail, by the same answer following uses.
  const railPeople = useRailPeople(presence.peers, deck.slides, frame.doc);

  // After the deck, which it pages: a thread's passage, or the person being
  // followed, may be on another slide.
  useTarget({
    mode,
    doc: frame.doc,
    epoch: frame.epoch,
    deck,
    annotations,
    selectedId,
    // In one column the comments pane hides the frame, which measures nothing.
    frameShown: !(singleColumn && pane === "comments"),
    follow: presence.followed,
    shareSlide: presence.setSlide,
    hash: routeHash,
    threads,
    onThread: openThread,
    onNotice: sayNotice,
    githubAnchors,
  });

  // A deck that scales itself by script renders at full size in the
  // script-free editor, half of it out of reach; the frame is laid out at the
  // slides' width and scaled to the stage instead. Styles the iframe element
  // only, never the document, so it carries no ordering obligation.
  const stageRef = useRef<HTMLDivElement>(null);
  const frameFit = useFrameFit({
    doc: frame.doc,
    epoch: frame.epoch,
    active: mode.kind === "editing",
    slides: deck.slides,
    stageRef,
  });

  // An editor's browser captures the published head's thumbnails once, for
  // every member's workspace card and rail. Primitives only, because the
  // record behind them changes every minute somebody reads (SPEC §2, §6d).
  const isDeck = deck.slides.length > 1 && deck.paged;
  const thumb = doc.meta?.thumb;
  const thumbNeeds = captureNeeds({
    reading: mode.kind === "reading",
    draft: mode.kind === "reading" && mode.draft,
    shownVersion: doc.currentVersion,
    headVersion: doc.meta?.currentVersion ?? "",
    isDocEditor,
    isOwner,
    expired: frozen,
    sandboxed: mode.kind !== "reading" || mode.sandboxed,
    globallyTrusted: doc.meta?.trusted === true,
    thumbVersion: thumb?.versionId ?? null,
    thumbRevision: thumb?.rev ?? 1,
    hasCover: Boolean(thumb?.cover),
    hasSlides: Boolean(thumb?.slides),
    isDeck,
    slideCount: deck.slides.length,
  });
  useThumbCapture({
    docId,
    version: doc.meta?.currentVersion ?? "",
    frameDoc: frame.doc,
    epoch: frame.epoch,
    slides: deck.slides,
    isDeck,
    baseHref: contentBase(docId, doc.meta?.currentVersion ?? ""),
    needs: thumbNeeds,
  });

  useReadingSession({
    docId,
    versionId: doc.currentVersion || null,
    k: linkKey,
    doc: frame.doc,
    epoch: frame.epoch,
    enabled: mode.kind === "reading" && !mode.draft,
  });

  // Closes the gap the server-side shell title cannot: SPA navigation between
  // documents never re-requests `/d/**`, and a member of a private document
  // gets the generic shell regardless. Reads nothing from the frame and puts
  // nothing in the document the frame owns, so the decoration-ordering rule
  // above does not apply to it.
  useDocumentTitle(doc.title);

  // Subscribed again once the document is resolved as the reader signed in
  // now: on an unlisted document, the threads become readable only after
  // /unlock has recorded that account's grant.
  useEffect(() => {
    if (!doc.currentVersion || throughFolder) return;
    return listAnnotations(
      docId,
      doc.currentVersion,
      (anns) => {
        setAnnotationsUnreadable(false);
        setAnnotations(anns);
        settleComments(anns);
        setThreadsLanded(doc.currentVersion);
      },
      // Unreadable is not "none": the panel stays undecided, which reads as
      // closed, and the reader can still open it.
      () => {
        setAnnotationsUnreadable(true);
        setAnnotations([]);
        setThreadsLanded(doc.currentVersion);
      },
    );
  }, [docId, doc.currentVersion, settleComments, doc.resolvedFor, throughFolder]);

  // The explorer steps aside while this reader edits, from the moment they ask
  // to: its links would leave the document, and leaving drops what the editor
  // has not saved yet. The slide rail's precedent: the editor's bar has no
  // control to bring it back.
  const { setSuppressed: suppressExplorer } = explorer;
  const editingSoon = wantsEdit || mode.kind === "editing";
  useEffect(() => suppressExplorer(editingSoon), [suppressExplorer, editingSoon]);
  useEffect(() => () => suppressExplorer(false), [suppressExplorer]);

  useEffect(() => {
    if (!signedIn) return;
    const stopTeams = listMyTeams(emailLower, setTeams, () => setTeams([]));
    const stopFolders = listMyFolders(emailLower, setFolders, () => setFolders([]));
    return () => {
      stopTeams();
      stopFolders();
    };
  }, [signedIn, emailLower]);

  useEffect(() => {
    if (doc.format && frame.epoch > 0) {
      logEvent({
        name: "doc_open",
        params: { format: doc.format, sandboxed: !trust.trusted },
      });
    }
  }, [doc.format, frame.epoch > 0]);

  /** Make a thread on a passage, and show it. */
  const createThread = useCallback(
    async (anchor: Anchor) => {
      if (!user) return;
      setCommenting(true);
      try {
        const annId = await createAnnotation(
          docId,
          doc.currentVersion,
          anchor,
          user.uid,
          emailLower,
        );
        logEvent({ name: "annotation_create", params: {} });
        setSelectedId(annId);
        setCommentsOpen(true);
        setPane("comments");
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setCommenting(false);
      }
    },
    [user, docId, doc.currentVersion, emailLower, toast, setCommentsOpen],
  );

  /** Turn the current selection into a thread. */
  const startComment = useCallback(async () => {
    if (!canWrite || !frame.doc) return;
    // Measured now, whoever is asking: the selection will not outlive this page.
    const anchor = describeAnchorFromSelection(frame.doc);
    if (!anchor) return;
    if (!user) {
      // The comment posts after they have signed in. Losing the passage here is
      // where this feature dies.
      setPendingComment({ docId, version: doc.currentVersion, anchor });
      setCommentsOpen(true);
      setPane("comments");
      return;
    }
    await createThread(anchor);
  }, [canWrite, frame.doc, user, docId, doc.currentVersion, createThread, setCommentsOpen]);

  /** To the sign-in page and back to this exact place: the version, the link key, the hash. */
  const signInToComment = useCallback(() => {
    if (pendingComment) savePendingComment(pendingComment);
    const { pathname, search, hash } = window.location;
    navigate(`/signup?next=${encodeURIComponent(`${pathname}${search}${hash}`)}`);
  }, [pendingComment, navigate]);

  /** Open the suggestion form on the current selection, trimmed to its text. */
  const startSuggest = useCallback(() => {
    if (!canSuggest) return;
    const d = frame.doc;
    const sel = d?.getSelection();
    if (!d || !sel || sel.rangeCount === 0) return;
    const range = trimToText(sel.getRangeAt(0));
    const anchor = describeAnchorFromRange(d, range);
    if (!anchor) return;
    const view = d.defaultView;
    setSuggesting({
      version: doc.currentVersion,
      anchor,
      position: popoverPosition(range.getBoundingClientRect(), {
        width: view?.innerWidth ?? 0,
        height: view?.innerHeight ?? 0,
      }),
    });
  }, [canSuggest, doc.currentVersion, frame.doc]);

  const submitSuggest = useCallback(
    async (replacement: string, note: string) => {
      if (!canSuggest || !suggesting || suggesting.version !== doc.currentVersion) return;
      try {
        const { annId } = await suggestEdit({
          docId,
          versionId: doc.currentVersion,
          anchor: suggesting.anchor,
          replacement,
          ...(note ? { note } : {}),
          ...(linkKey ? { k: linkKey } : {}),
        });
        setSuggesting(null);
        frame.doc?.getSelection()?.removeAllRanges();
        // Where it lands: its thread, open, so the author sees it took.
        setSelectedId(annId);
        setCommentsOpen(true);
        setPane("comments");
      } catch (e) {
        // The form stays open with what they wrote, so a retry costs nothing.
        toast.error((e as Error).message);
      }
    },
    [canSuggest, suggesting, docId, doc.currentVersion, linkKey, frame.doc, setCommentsOpen, toast],
  );

  /**
   * Finish a comment the reader started before signing in, from the anchor kept for
   * it. One thing rather than "please highlight it again", which is the version of
   * this feature nobody uses twice.
   */
  useEffect(() => {
    if (!pendingComment || !signedIn || !user) return;
    // Not until the document is resolved as this account: on an unlisted
    // document that is what records the grant the comment is written under.
    if (doc.resolvedFor !== user.uid) return;
    setPendingComment(null);
    clearPendingComment();
    if (!canWrite) return;
    // A new version came out while they signed in, and the passage may not be in it.
    if (pendingComment.version !== doc.currentVersion) {
      toast.show("A new version came out while you signed in. Select the passage again to comment on it.");
      return;
    }
    void createThread(pendingComment.anchor);
  }, [pendingComment, signedIn, user, doc.resolvedFor, doc.currentVersion, canWrite, createThread, toast]);

  const commit = useCallback(async () => {
    if (!canEdit || mode.kind !== "editing" || mode.baseVersion !== doc.currentVersion) return;
    setCommitting(true);
    try {
      // Saved first, every time, and published only if that save went
      // through: never the previous draft's bytes reported as published.
      if (mode.kind !== "editing") return;
      const result = await publishSaved(editor.flushNow, () => commitVersion(docId, mode.baseVersion));
      if (!result) {
        toast.error("The draft didn’t save, so nothing was published. Try again.");
        return;
      }
      logEvent({ name: "version_commit", params: { format: doc.format } });
      // The server has retired the exact live session consumed by this commit.
      setWantsEdit(false);
      if (firstPublish) announceFirstPublish();
      else
        toast.show(
          result.deduped
            ? "No changes to publish — the content is identical."
            : `Published ${result.versionId}.`,
        );
      navigate(`/d/${docId}`);
    } catch (e) {
      if (e instanceof UnresolvedCommentsError) toast.error(e.message);
      else if (e instanceof StaleVersionError) toast.error(e.message);
      else toast.error((e as Error).message);
    } finally {
      setCommitting(false);
    }
  }, [editor, mode, docId, doc.format, navigate, toast, setWantsEdit, firstPublish, announceFirstPublish]);

  /** The first publish from reading, when the copy is to go out as it is or was filled in earlier. */
  const [publishing, setPublishing] = useState(false);
  const publishCopy = useCallback(async () => {
    setPublishing(true);
    try {
      await commitVersion(docId, "v0");
      logEvent({ name: "version_commit", params: { format: doc.format } });
      announceFirstPublish();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }, [docId, doc.format, toast, announceFirstPublish]);

  /** The export: a scrubbed, stamped snapshot of what the frame shows (SPEC §20). */
  // A document with artboards offers them as images, each at its own size (SPEC §20).
  const artboardCount = useMemo(() => scanArtboards(frame.doc).length, [frame.doc]);

  const printCurrent = useCallback(() => {
    if (!frame.doc) return;
    // The export waits for the files beside the page, which can take a second
    // or two: it says so while it does, and a press during the wait opens no
    // second dialog (printDoc resolves false and nothing is counted).
    void printDoc(frame.doc, {
      baseHref: contentBase(docId, doc.currentVersion, linkKey || undefined),
      marking: doc.marking,
      title: doc.title,
      version: doc.currentVersion,
      user: emailLower,
      onSlow: (ready) => void toast.during("Preparing the print…", ready),
      onIncomplete: (missing) => toast.error(incompletePrintMessage(missing)),
    })
      .then((printed) => {
        if (printed) logEvent({ name: "export", params: { kind: "pdf" } });
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not open a print view."));
  }, [frame.doc, docId, doc.currentVersion, linkKey, doc.marking, doc.title, emailLower, toast]);

  // The owner stays on the page: it is theirs to read in the Trash, and the
  // banner that says so carries Restore, as the toast's Undo does (SPEC §4).
  const restoreTrashed = useCallback(() => void restoreFromTrash(toast, "doc", docId, doc.title), [toast, docId, doc.title]);
  const trashThis = useCallback(() => void moveToTrash(toast, "doc", docId, doc.title), [toast, docId, doc.title]);

  // The browser's print, both ways it is reached. Cmd+P is the export above;
  // File → Print, which no event can redirect, prints this page with the
  // chrome hidden and the frame opened to its full height.
  usePrinting({
    doc: frame.doc,
    epoch: frame.epoch,
    enabled: dialog === null && mode.kind === "reading",
    onPrint: printCurrent,
  });

  // A file dropped onto the document opens the upload dialog with it, for
  // whoever may upload, while reading. Never while editing, where a drop
  // belongs to the editor, nor while presenting (SPEC §2).
  const openUpload = useCallback((pick: Pick | null) => {
    if (!offersUpload) return;
    setDroppedPick(pick);
    setDialog("upload-version");
  }, [offersUpload]);
  const versionDrop = useVersionDrop({
    enabled: offersUpload && mode.kind === "reading" && !presenting && dialog === null,
    doc: frame.doc,
    epoch: frame.epoch,
    // Everything dropped at once is one upload: a folder, or files together.
    onDrop: (picks) => void picks.then((list) => { if (list.length > 0) openUpload(combine(list)); }),
  });

  const editorMounted = useRef(true);
  useEffect(() => {
    editorMounted.current = true;
    return () => { editorMounted.current = false; };
  }, []);
  const activeEditor = useRef({ origin: editingOrigin, doc: frame.doc });
  activeEditor.current = { origin: editingOrigin, doc: frame.doc };
  /**
   * Leave the editor without publishing.
   *
   * The pending autosave is flushed FIRST. `useInlineEditor`'s cleanup clears
   * the debounce timer, so leaving within a second of the last keystroke would
   * otherwise drop that keystroke on the floor — silently, since the draft that
   * remains looks perfectly healthy.
   */
  const stopEditing = useCallback(async () => {
    const started = activeEditor.current;
    const saved = await editor.flushUnsaved();
    if (!editorMounted.current || activeEditor.current.origin !== started.origin || activeEditor.current.doc !== started.doc) return;
    if (!saved) {
      toast.error("Your changes are not fully saved and shared. Keep this editor open and try again.");
      return;
    }
    setWantsEdit(false);
  }, [editor, toast, setWantsEdit]);

  const interactionVersion = useRef(doc.currentVersion);
  useEffect(() => {
    if (!canWrite || interactionVersion.current !== doc.currentVersion) {
      if (!canWrite) setWantsEdit(false);
      setSuggesting(null);
      setReview(null);
    }
    interactionVersion.current = doc.currentVersion;
  }, [canWrite, doc.currentVersion, setWantsEdit]);

  // Leaving the editor ends the review pass; it lives in the editing session.
  useEffect(() => {
    if (!wantsEdit) setReview(null);
  }, [wantsEdit]);

  /** Whether this browser accepted anything in the pass now open: the only case with a result to publish. */
  const acceptedInPass = useRef(false);

  /** Open the review pass in the editor, on one suggestion or the first. */
  const startReview = useCallback(
    (annId?: string) => {
      if (!canEdit) return;
      acceptedInPass.current = false;
      setReview({ currentId: annId ?? pendingSuggestions[0]?.annId ?? null });
      setWantsEdit(true);
    },
    [pendingSuggestions, setWantsEdit],
  );

  // Somebody decided the one on screen — this browser, another approver, or
  // its author by withdrawing it — so move on to the one after it; and close
  // the pass once nothing is left to decide, saying only what is true.
  const lastPending = useRef(pendingSuggestions.map((a) => a.annId));
  useEffect(() => {
    const before = lastPending.current;
    const now = pendingSuggestions.map((a) => a.annId);
    lastPending.current = now;
    if (!review) return;
    if (now.length === 0) {
      setReview(null);
      if (before.length > 0) {
        toast.show(
          passEndNotice({
            acceptedHere: acceptedInPass.current,
            openComments: annotations.some((a) => !a.resolved),
            unreadable: annotationsUnreadable,
          }),
        );
      }
      return;
    }
    const next = followingSuggestion(before, now, review.currentId);
    if (next !== review.currentId) setReview({ currentId: next });
  }, [review, pendingSuggestions, annotations, annotationsUnreadable, toast]);

  const suggestionWhere = useCallback(
    (annId: string) => ({ docId, versionId: doc.currentVersion, annId, ...(linkKey ? { k: linkKey } : {}) }),
    [docId, doc.currentVersion, linkKey],
  );

  const acceptCurrent = useCallback(
    async (a: Annotation) => {
      if (!canEdit || deciding || !a.suggestion) return;
      setDeciding(true);
      try {
        const outcome = await acceptInSession({
          check: () => (frame.doc ? resolveSuggestion(frame.doc, a.anchor, a.suggestion!.replacement).state : "stale"),
          claim: () => claimSuggestion({ ...suggestionWhere(a.annId), replacement: a.suggestion!.replacement }),
          release: () => releaseSuggestion(suggestionWhere(a.annId)),
          apply: () => (frame.doc ? applySuggestion(frame.doc, a.anchor, a.suggestion!.replacement) : "failed"),
          flush: () => editor.flushNow(),
          saveFailed: () => editor.saveFailed(),
          record: () => {
            // Set before the request, not after it: the snapshot that drops it
            // from pending can arrive before the response, and end the pass
            // first. By now the change is in the saved draft either way.
            acceptedInPass.current = true;
            return acceptSuggestion({ ...suggestionWhere(a.annId), replacement: a.suggestion!.replacement });
          },
        });
        if (outcome === "stale") {
          toast.error("The text has changed since this was suggested, so it can’t be applied.");
        } else if (outcome === "failed") {
          toast.error("The change couldn’t be made in the document, so nothing was accepted. Try again, or make it by hand.");
        } else if (outcome === "unverified") {
          toast.error("The passage changed, but not as suggested, and it couldn’t be undone. Check it before you publish. Nothing was accepted.");
        } else if (outcome === "changed-after-apply") {
          toast.error("The suggestion changed after its previous text was saved in the draft. Nothing was accepted. Review that change and undo it if needed before deciding the revised suggestion.");
        } else if (outcome === "unrecorded") {
          toast.error("The change is in the draft, but accepting it wasn’t recorded. Accept it again to record it.");
        } else if (outcome === "unsaved") {
          toast.error("The change is made, but the draft didn’t save, so it isn’t accepted yet. Accept it again once it saves.");
        }
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setDeciding(false);
      }
    },
    [canEdit, deciding, suggestionWhere, frame.doc, editor, toast],
  );

  const rejectCurrent = useCallback(
    async (a: Annotation, reason: string): Promise<boolean> => {
      if (!canWrite || deciding) return false;
      setDeciding(true);
      try {
        await rejectSuggestion({ ...suggestionWhere(a.annId), ...(reason ? { reason } : {}) });
        return true;
      } catch (e) {
        toast.error((e as Error).message);
        return false;
      } finally {
        setDeciding(false);
      }
    },
    [canWrite, deciding, suggestionWhere, toast],
  );

  const githubMenu = useDocGitHubEntries(doc.meta, folders, emailLower);
  const menuEntries: MenuEntry[] = useMemo(() => {
    const entries: MenuEntry[] = [
      { id: "h-export", label: "Download", heading: true },
      {
        id: "html",
        label: doc.format === "markdown" ? "Download the rendered HTML" : "Download the HTML",
        onSelect: () => {
          void toast
            .during(
              "Downloading…",
              downloadEntry(docId, doc.currentVersion, doc.entry, doc.title, {
                linkKey: linkKey || undefined,
              }),
            )
            .catch((e) => toast.error((e as Error).message));
          logEvent({ name: "export", params: { kind: "html" } });
        },
      },
    ];
    if (doc.sourceEntry) {
      entries.push({
        id: "source",
        label: "Download the Markdown source",
        onSelect: () => {
          void toast
            .during(
              "Downloading…",
              downloadSource(
                docId,
                doc.currentVersion,
                doc.sourceEntry!,
                doc.title,
                linkKey || undefined,
              ),
            )
            .catch((e) => toast.error((e as Error).message));
          logEvent({ name: "export", params: { kind: "html" } });
        },
      });
    }
    if (doc.fileCount > 1) {
      entries.push({
        id: "zip",
        label: "Download everything as a .zip",
        onSelect: () => {
          downloadZip(docId, doc.currentVersion, linkKey || undefined);
          logEvent({ name: "export", params: { kind: "zip" } });
        },
      });
    }
    // On a phone Print is listed here instead of on the toolbar: the bar
    // already fills 400px, and printing from a phone is rare enough to sit one
    // tap further away. Anywhere wider it is a button and is not listed twice.
    if (condensed) entries.push({ id: "pdf", label: "Print or save as PDF", onSelect: printCurrent });
    entries.push(
      { id: "image", label: artboardCount ? "Download images…" : "Export an image…", onSelect: () => setDialog("image") },
      { id: "sep1", separator: true },
    );

    entries.push({ id: "h-doc", label: "This document", heading: true });
    // The address follows the slide too; this is the same link, in one step (SPEC §6e).
    if (isDeck) {
      entries.push({
        id: "copy-slide-link",
        label: "Copy link to this slide",
        onSelect: () => {
          const slide = deck.slides[deck.locate()];
          if (slide) void copyLinkTo(slideTarget(slide));
        },
      });
    }
    // For every reader: how long it is and when it was updated is anyone's to
    // know; who did it and every version is a member's (DetailsPanel).
    entries.push({ id: "details", label: "Details…", onSelect: () => setDialog("details") });
    // Where GitHub holds it, once it has reached there (SPEC §27).
    entries.push(...githubMenu);
    // Its owner's and editors', on a document or a template, on the version a restyle is made from (SPEC §25).
    if (doc.meta && offersDesign({ signedIn, editor: isDocEditor, kind, writable: canWrite })) {
      entries.push({
        id: "design",
        label: "Design…",
        onSelect: () => {
          setDesignStart(undefined);
          setDialog("design");
        },
      });
    }
    // A design system's page: try it on one of your own documents (SPEC §25).
    if (kind === "design" && signedIn && doc.meta && !unpublished) {
      entries.push({ id: "try-design", label: "Try it on a document…", onSelect: () => setDialog("try-design") });
    }
    // What its readers' agents are told (SPEC §26).
    if (offersInstructions({ signedIn, editor: isDocEditor, version: doc.version })) {
      entries.push({ id: "agents", label: "Instructions for agents…", onSelect: () => setDialog("agents") });
    }
    // For every reader, alone or not: the eye beside the people is there only
    // while somebody else is (SPEC §6, §16).
    entries.push(othersMenuEntry(othersShown, setOthersShown));
    // Only for a document that has notes, and not while editing them. Hiding
    // or showing them moves every slide below, so the reader stays on theirs.
    if (notesCount > 0 && mode.kind !== "editing") {
      entries.push(
        notesMenuEntry(notesShown, (next) => {
          const at = deck.slides.length > 0 ? deck.locate() : -1;
          setNotesShown(next);
          if (at >= 0) requestAnimationFrame(() => deck.goTo(at));
        }),
      );
    }
    // For every reader, owner and anonymous alike — a reader who is not signed
    // in is sent to sign in and comes back to the fork (SPEC §21).
    // A template's fork is a copy of the template itself, for making your own version of it.
    const forkWord = isTemplate
      ? forkVersion ? "Copy this version of the template" : "Copy the template"
      : forkVersion ? "Fork this version" : "Fork";
    entries.push({
      id: "fork",
      label: forkWord,
      disabled: forking || unpublished,
      reason: unpublished ? "Publish it first: until then it can't be copied." : undefined,
      onSelect: fork,
    });
    // Any document you can read can start a template: an as-is copy, or a general one your agent makes (SPEC §26).
    if (kind === "document" && signedIn) {
      entries.push({
        id: "make-template",
        label: "Make a template from this…",
        disabled: unpublished,
        reason: "Publish it first: until then it can't be copied.",
        onSelect: () => setDialog("make-template"),
      });
    }
    if (doc.meta) {
      entries.push({ id: "stats", label: "Activity", onSelect: () => setDialog("stats") });
      if (offersUpload) {
        // Not reachable while editing: the editor's toolbar replaces this menu.
        entries.push({ id: "upload-version", label: "Upload a new version…", onSelect: () => openUpload(null) });
      }
      // One entry for who has access AND who can see it: they were two, and
      // the second was found only by reading this menu. Everyone it is shared
      // with opens it; what they may change there is the dialog's to say (SPEC §2).
      if ((isOwner || isMember) && !trashed) {
        entries.push({
          id: "share",
          label: "Share…",
          disabled: unpublished,
          reason: "Publish it first: until then only you can see it.",
          onSelect: () => setDialog("share"),
        });
      }
      if (isOwner && !trashed) {
        entries.push({ id: "marking", label: "Marking on exports…", onSelect: () => setDialog("marking") });
      }
      if (isOwner) {
        entries.push(
          { id: "forks", label: "Forks…", onSelect: () => setDialog("forks") },
          trashed
            ? { id: "restore", label: "Restore from Trash", onSelect: restoreTrashed }
            : { id: "trash", label: "Move to Trash", danger: true, onSelect: trashThis },
        );
      }
    }

    // Version 0 is a template's copy before its first publish, never a version of this document.
    const listed = doc.versions.filter((v) => v.versionId !== "v0");
    if (listed.length > 1) {
      entries.push({ id: "sep2", separator: true });
      entries.push({ id: "h-versions", label: "Versions", heading: true });
      for (const v of [...listed].reverse().slice(0, 8)) {
        entries.push({
          id: v.versionId,
          label:
            v.versionId === doc.meta?.currentVersion
              ? `${v.versionId} — current`
              : v.versionId,
          disabled: v.versionId === doc.currentVersion,
          onSelect: () => navigate(`/d/${docId}/${v.versionId}${linkKey ? `?k=${encodeURIComponent(linkKey)}` : ""}`),
        });
      }
    }
    return entries;
  }, [doc, docId, linkKey, isOwner, navigate, toast, fork, forking, forkVersion, offersUpload, openUpload, condensed, printCurrent, trashed, trashThis, restoreTrashed, isDeck, deck.slides, deck.locate, copyLinkTo, othersShown, setOthersShown, notesCount, notesShown, setNotesShown, deck.goTo, mode.kind, isTemplate, unpublished, kind, signedIn, isDocEditor, canWrite, artboardCount, githubMenu]);

  const showComments = commentsOpen && Boolean(doc.currentVersion) && !throughFolder;

  // On a phone the bars leave while the reader scrolls down, wherever nothing else
  // needs them. A list rather than a guess at what else might: the last term of
  // `enabled` is the kill switch, should this ever have to go.
  const chromeHidden = useChromeAutoHide({
    enabled:
      condensed &&
      mode.kind === "reading" &&
      pane === "doc" &&
      // Beside the document, as a tablet or a phone on its side has it, it is in use too.
      (singleColumn || !showComments) &&
      !isDeck &&
      !presenting &&
      dialog === null &&
      suggesting === null &&
      !commenting &&
      // The bars stay while the explorer's drawer is over them.
      !(explorer.open && explorer.drawer) &&
      !frame.loadError,
    doc: frame.doc,
    epoch: frame.epoch,
    // A banner is news, and a followed peer's chip is in those bars.
    revealKey: [
      draftOnScreen ? "draft" : "",
      live.newVersion ?? "",
      live.conflict ? "conflict" : "",
      liveTrust.shouldOffer ? "trust" : "",
      annotationLayer.orphaned.length,
      trashed ? "trashed" : "",
      presence.following ?? "",
    ].join("|"),
    frozen: () => {
      const selection = frame.doc?.getSelection();
      return Boolean(presence.following) || Boolean(selection && !selection.isCollapsed);
    },
  });

  // Nothing is asked for until the gate settles, so on a full page load the
  // first wait is the sign-in round trip, and it is named as such. Try again
  // reloads the page: a stalled sign-in or Listen does not recover in place.
  if (doc.loading) {
    return (
      <Loading
        label={gate === "loading" ? signingInLabel(movingTo) : "Opening the document"}
        onRetry={() => window.location.reload()}
      />
    );
  }
  if (doc.notFound) return <NotHere />;

  const editingNow = mode.kind === "editing";
  /**
   * The navigator is for DECKS, not for anything with two sections in it.
   *
   * `paged` is true only when slides measure about one viewport tall, which is
   * the same signal the arrow keys already use. Without it a long article gets
   * a rail of illegible thumbnails of prose — sections whose heights differ
   * tenfold, scaled to a smudge — and the reader pays a function invocation per
   * preview for the privilege. It is latched in `useDeck`, so opening the rail
   * cannot narrow the frame into changing the answer.
   */
  const hasSlides = deck.slides.length > 1 && deck.paged;
  // The published deck's stored rail, when this is exactly what was captured:
  // one request per slide, kept by the browser, instead of a live preview that
  // fetches each slide's assets again on every visit. Null while editing or on
  // a draft, whose slides are not the stored ones.
  const railImages = storedSlideImages(docId, doc.meta?.thumb, {
    reading: mode.kind === "reading",
    draft: mode.kind === "reading" && mode.draft,
    shownVersion: doc.currentVersion,
    slideCount: deck.slides.length,
  });
  // The same base the print export uses. Without it a preview's relative
  // images resolve against the app origin and every one of them 404s.
  const baseHref = contentBase(docId, doc.currentVersion, linkKey || undefined);
  // Structural slide edits are DOM surgery: they fire no input event, so
  // autosave has to be told, and the slide list has to be read again.
  const onSlidesChanged = () => {
    frame.doc?.dispatchEvent(new Event("input", { bubbles: true }));
    deck.rescan();
  };

  return (
    <div className="viewer" data-pane={pane} data-chrome={chromeHidden ? "hidden" : undefined}>
      {editingNow ? (
        <EditToolbar
          format={doc.formatReady ? doc.format : null}
          doc={frame.doc}
          saveState={editor.saveState}
          saveError={editor.saveError}
          sharing={shared.state}
          onCommit={() => void commit()}
          onExit={() => void stopEditing()}
          committing={committing}
          firstPublish={firstPublish}
          commitDisabled={!reviewReady || annotations.some((a) => !a.resolved)}
          commitDisabledReason={!reviewReady ? "Wait for the shared document to join." : publishBlockedReason({
            pending: pendingSuggestions.length,
            unresolved: annotations.some((a) => !a.resolved),
            canDecide: isApprover(doc.meta, emailLower),
          })}
        />
      ) : null}
      {editingNow ? (
        <ReviewBar
          pending={pendingSuggestions}
          canDecide={isApprover(doc.meta, emailLower)}
          reviewing={review !== null}
          currentId={review?.currentId ?? null}
          stale={reviewLayer.stale}
          ready={reviewReady}
          busy={deciding}
          onStart={() => startReview()}
          onGo={(annId) => setReview({ currentId: annId })}
          onAccept={(a) => void acceptCurrent(a)}
          onReject={rejectCurrent}
          onDone={() => setReview(null)}
        />
      ) : (
        <ViewerToolbar
          title={doc.title}
          folderId={trail.folderId}
          folders={trail.folders}
          sync={syncChip}
          kind={trail.kind}
          signedIn={signedIn}
          design={
            worn && doc.meta && offersDesign({ signedIn, editor: isDocEditor, kind, writable: canWrite })
              ? {
                  title: worn.title,
                  onOpen: () => {
                    setDesignStart(undefined);
                    setDialog("design");
                  },
                }
              : null
          }
          versionLabel={unpublished ? "Not published yet" : draftOnScreen ? `${doc.currentVersion} · draft` : `${doc.currentVersion}${shownWords === undefined ? "" : ` · ${readingMinutes(shownWords)} min`}`}
          onDetails={() => setDialog("details")}
          // The member record, or the projection: a reader of a public document
          // who is not a member is told too, which is what the projection
          // carries the date for (SPEC §17).
          expiresAt={doc.meta?.expiresAt ?? doc.publicDoc?.expiresAt ?? null}
          expiryOf={throughFolder ? "folder-link" : "document"}
          expiryLevel={doc.meta ? doc.meta.visibility ?? "private" : doc.publicDoc?.visibility ?? null}
          onExpiry={isOwner && !unpublished ? () => setDialog("share") : undefined}
          peers={presence.peers}
          following={presence.following}
          onToggleFollow={presence.toggleFollow}
          othersShown={othersShown}
          onToggleOthers={() => setOthersShown(!othersShown)}
          commentsOpen={commentsOpen}
          onToggleComments={throughFolder ? undefined : () => setCommentsOpen((v) => !v)}
          // A design system's page is made from its files, so Edit opens them, for its editors (SPEC §25).
          canEdit={canEdit && (kind !== "design" || isDocEditor)}
          // Share for everyone it is shared with, Fork in ⋮ for them; Fork in this slot for everyone else (SPEC §21).
          canShare={(isOwner || isMember) && !trashed && !unpublished}
          onShare={() => setDialog("share")}
          // A copy is its owner's alone until published: nothing to fork yet (SPEC §26).
          onFork={unpublished ? undefined : fork}
          forkLabel={isTemplate ? "Copy the template" : "Fork"}
          onRename={mayRename ? () => setDialog("rename") : undefined}
          onUseTemplate={isTemplate ? useThisTemplate : undefined}
          onUseDesign={offersUseDesign({ kind, signedIn }) ? useThisDesign : undefined}
          handoff={handoff}
          forking={forking}
          forked={forked}
          // The count is the owner's to be shown here; a member still sees it
          // on the workspace card, as they see the view count (SPEC §21).
          forkCount={isOwner ? (doc.meta?.stats?.forks ?? 0) : 0}
          lineage={lineage.lineage}
          onOpenForks={() => setDialog("forks")}
          editing={wantsEdit}
          onToggleEdit={() =>
            void (wantsEdit ? stopEditing() : canEdit && (kind === "design" ? openSource("DESIGN.md") : setWantsEdit(true)))
          }
          offerTrust={liveTrust.shouldOffer && !showsDraft && isCurrent}
          onOpenTrust={() => setDialog("trust")}
          hasSlides={hasSlides}
          railOpen={railOpen}
          onToggleRail={() => setRailOpen((open) => !open)}
          onOverview={() => deck.setOverviewOpen(true)}
          onPresent={startPresenting}
          onPrint={condensed ? undefined : printCurrent}
          menuEntries={menuEntries}
          pane={pane}
          onPane={(next) => {
            setPane(next);
            // The panel shows only while it is open; with no open threads it
            // starts closed, and choosing the tab showed an empty screen.
            if (next === "comments") setCommentsOpen(true);
          }}
          singleColumn={singleColumn}
        />
      )}

      {editOpenError || frame.loadError || editor.reloadRequired ? (
        <div className="banner banner-warn" role="alert">
          {editOpenError ?? frame.loadError ?? editor.saveError}{" "}
          <button className="btn btn-sm" onClick={() => void reloadEditing()}>Reload draft</button>
        </div>
      ) : null}
      {mode.kind === "editing" && shared.error ? (
        <div className="banner banner-warn" role="alert">
          {shared.error}{" "}
          {!shared.bound ? <button className="btn btn-sm" onClick={() => void setWantsEdit(false)}>Leave editing</button> : null}
        </div>
      ) : null}
      <ViewerBanners
        sync={syncBannerShown}
        leftBehind={leftBehind}
        trashed={trashed && isOwner ? { onRestore: restoreTrashed, kind } : null}
        unpublished={
          unpublished && firstPublish
            ? editingNow
              ? { publishWords: firstPublish }
              : {
                  publishWords: firstPublish,
                  onEdit: canEdit ? () => setWantsEdit(true) : undefined,
                  onPublish: isOwner ? () => void publishCopy() : undefined,
                  publishing,
                }
            : null
        }
        editingTemplate={editingNow && isTemplate}
        // Nobody else sees a copy before its first publish, so "everyone else still sees v0" is not true of it.
        draft={unpublished ? null : draftOnScreen}
        historical={!isCurrent && Boolean(doc.currentVersion)}
        onEdit={() => canEdit && setWantsEdit(true)}
        newVersion={live.newVersion}
        onOpenNewVersion={() => navigate(`/d/${docId}${linkKey ? `?k=${encodeURIComponent(linkKey)}` : ""}`)}
        onDismissNewVersion={live.dismissNewVersion}
        conflict={live.conflict}
        onTakeTheirs={() => {
          live.dismissConflict();
          void reloadEditing();
        }}
        onKeepMine={live.dismissConflict}
        designUpdate={
          designUpdated && worn
            ? {
                words: designUpdatedWords(worn, designDay),
                held,
                onRestyle: () => {
                  setDesignStart({ id: worn.id, title: worn.title });
                  setDialog("design");
                },
              }
            : null
        }
        orphanedCount={annotationLayer.orphaned.length}
        offerTrust={liveTrust.shouldOffer && !showsDraft && isCurrent}
        scriptsBuildContent={deck.scan.kind === "script-required"}
        onOpenTrust={() => setDialog("trust")}
      />

      {/* One source of truth for "is the panel there", because the layout and
          the panel must agree — a version-less document renders no panel
          whatever the toggle says. */}
      <div className="viewer-body" data-comments={showComments ? "open" : "closed"}>
        <div
          className="doc-frame-wrap"
          // One ratio for every thumbnail in the deck, published at the common
          // ancestor of the rail and the overview so they cannot disagree.
          style={{ ["--thumb-ratio" as string]: String(deck.shape.ratio) }}
        >
          {/* Presenting hides the rail; the overview stays reachable, so there
              is still a way to jump without leaving the presentation. */}
          {/* While editing the rail stays out as it always has: the editor's toolbar
              has no control to bring it back. */}
          {hasSlides && (railOpen || editingNow) && !presenting ? (
            <SlidePanel
              slides={deck.slides}
              current={deck.current}
              editable={editingNow && reviewReady}
              drawerOpen={singleColumn ? railOpen || editingNow : undefined}
              baseHref={baseHref}
              ratio={deck.shape.ratio}
              images={railImages}
              people={railPeople}
              onGoTo={(index) => {
                deck.goTo(index);
                // A drawer over the slide just chosen is in the way of looking at it.
                if (singleColumn && !editingNow) setRailOpen(false);
              }}
              onChanged={onSlidesChanged}
            />
          ) : null}
          {hasSlides && railOpen && singleColumn && !editingNow && !presenting ? (
            <button type="button" className="rail-scrim" aria-label="Close the slide list" onClick={() => setRailOpen(false)} />
          ) : null}
          {/*
            The frame gets its own positioned box, and SelectionFab lives INSIDE
            it. The FAB is placed from a rect read through the frame's viewport
            but rendered against its offset parent, so leaving it a child of the
            wrapper would put every button a rail's width too far left the moment
            the rail took a column.
          */}
          <div
            className="doc-frame-stage"
            ref={stageRef}
            style={frameFit ? { overflow: "hidden" } : undefined}
            {...versionDrop.handlers}
          >
            {frame.frameProps ? (
              <iframe
                {...frame.frameProps}
                ref={frame.ref}
                className="doc-frame"
                title={doc.title}
                style={frameFit}
              />
            ) : null}
            {/* Over the frame, never in it: this is the parent's DOM, so it
                cannot reach the document's serialized bytes. It covers every
                load the frame makes — first open, edit mode, a trust grant, a
                reload — which is a blank white box without it. */}
            {frame.loading ? (
              <div className="frame-loading">
                <Loading label="Loading the page" onRetry={frame.reload} />
              </div>
            ) : null}
            {/* Over the frame, like the loading cover, and for the same
                reason: a drag over the frame is the frame's, so this is what
                takes the drop once a file has been dragged in. */}
            {versionDrop.over ? (
              <div className="frame-drop">
                <Icon name="upload" size={28} />
                <strong>Drop to publish a new version</strong>
                <span className="caption">A page, a folder, or the files to replace. You’ll see what changes before anything is published.</span>
              </div>
            ) : null}
            <SelectionFab
              doc={frame.doc}
              epoch={frame.epoch}
              enabled={mode.kind === "reading" && !commenting && !suggesting}
              label={user ? "Comment" : "Sign in to comment"}
              // A link is anyone's to copy; a comment only where they may write.
              // A copy takes no comments or suggestions until its first publish (SPEC §26).
              onComment={canWrite && !unpublished ? () => void startComment() : undefined}
              link={{
                targetOf: (range) => targetForNode(range.startContainer, deck.slides, deck.paged),
                onCopy: (target) => void copyLinkTo(target),
              }}
              suggest={
                canSuggest && !unpublished
                  ? { onSuggest: startSuggest, onRefused: (reason) => toast.show(reason) }
                  : undefined
              }
            />
            {suggesting ? (
              <SuggestPopover
                position={suggesting.position}
                docked={coarsePointer}
                exact={suggesting.anchor.exact}
                initial={suggesting.anchor.exact}
                submitLabel="Suggest"
                onSubmit={submitSuggest}
                onCancel={() => setSuggesting(null)}
              />
            ) : null}
          </div>
          {presenting && hasSlides ? (
            <span className="present-counter">
              {deck.current + 1} / {deck.slides.length}
            </span>
          ) : null}
          {deck.overviewOpen && hasSlides ? (
            <SlideOverview
              slides={deck.slides}
              current={deck.current}
              baseHref={baseHref}
              ratio={deck.shape.ratio}
              images={railImages}
              onGoTo={deck.goTo}
              onClose={() => deck.setOverviewOpen(false)}
            />
          ) : null}
          {presenting ? (
            <button
              type="button"
              className="btn present-exit"
              onClick={stopPresenting}
            >
              Exit
            </button>
          ) : null}
        </div>

        {showComments ? (
          <Sidebar
            key={`${docId}/${doc.currentVersion}`}
            readOnly={!canWrite}
            docId={docId}
            versionId={doc.currentVersion}
            annotations={annotations}
            orphaned={annotationLayer.orphaned}
            stale={mode.kind === "editing" ? reviewStale : annotationLayer.stale}
            isApprover={isApprover(doc.meta, emailLower)}
            linkKey={linkKey || undefined}
            onReview={canEdit ? startReview : undefined}
            selectedId={selectedId}
            canComment={canWrite && signedIn && !unpublished}
            signedIn={signedIn}
            peers={presence.peers}
            uid={user?.uid ?? null}
            emailLower={emailLower}
            onSelect={setSelectedId}
            onCopyLink={(threadId) => void copyLinkTo({ kind: "comment", id: threadId })}
            reveal={linkedResolved}
            onComposing={presence.setComposing}
            onSignIn={signInToComment}
            selectionKept={pendingComment !== null}
            onClose={() => {
              setCommentsOpen(false);
              // In one column the panel IS the screen, and the frame is hidden while
              // this says "comments": closing it left nothing to look at.
              setPane("doc");
            }}
          />
        ) : null}
      </div>

      {dialog === "share" && doc.meta ? (
        <SharePanel
          target={{
            kind: "doc",
            id: docId,
            address,
            title: doc.title,
            ownerEmail: doc.meta.ownerEmail,
            ownerUid: doc.meta.ownerUid,
            viewers: doc.meta.viewers,
            editors: doc.meta.editors,
            suggesters: doc.meta.suggesters,
            approvers: doc.meta.approvers,
            members: doc.meta.members,
            editorMembers: doc.meta.editorMembers,
            approverMembers: doc.meta.approverMembers,
            reshare: doc.meta.reshare,
          }}
          teams={teams}
          isOwner={isOwner}
          me={emailLower ?? undefined}
          visibility={visibilityStateOf(doc.meta)}
          filed={readership(filedIn, emailLower)}
          github={itemAudience(doc.meta.sync ?? filedIn?.sync, folders)}
          onClose={() => setDialog(null)}
          onChanged={() => {}}
        />
      ) : null}

      {dialog === "trust" ? (
        <TrustDialog
          docId={docId}
          isOwner={isOwner}
          personallyTrusted={liveTrust.personallyTrusted}
          onClose={() => setDialog(null)}
          onPersonalTrust={liveTrust.grantPersonal}
        />
      ) : null}

      {dialog === "marking" && doc.meta ? (
        <MarkingDialog
          docId={docId}
          current={doc.meta.marking ?? MARKING_OFF}
          onClose={() => setDialog(null)}
          onChanged={() => {}}
        />
      ) : null}

      {dialog === "details" ? (
        <DetailsPanel
          title={doc.title}
          docId={docId}
          linkKey={linkKey || undefined}
          meta={doc.meta}
          publicDoc={doc.publicDoc}
          versions={doc.versions.filter((v) => v.versionId !== "v0")}
          viewing={doc.currentVersion}
          words={shownWords}
          slides={deck.slides.length}
          showDraft={isDocEditor}
          uses={isOwner && isTemplate ? (doc.meta?.stats?.uses ?? 0) : undefined}
          madeFrom={isOwner ? madeFrom : null}
          design={binding?.design ?? null}
          githubRepo={repoOf(doc.meta?.sync, trail.folders)}
          emailLower={emailLower}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "use" ? (
        <UsePanel
          target={{
            id: docId,
            address,
            title: doc.title,
            linkKey: linkKey || undefined,
            head: doc.currentVersion && doc.entry ? { version: doc.currentVersion, entry: doc.entry } : undefined,
          }}
          folders={folders}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "use-design" && kind === "design" ? (
        <UseDesignDialog design={{ id: docId, title: doc.title }} address={address} linkKey={linkKey || undefined} folders={folders} onTry={() => setDialog("try-design")} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "try-design" && kind === "design" ? (
        <TryDesignDialog design={{ id: docId, title: doc.title }} emailLower={emailLower} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "design" && kind !== "design" && doc.format ? (
        <DesignDialog
          docId={docId}
          address={address}
          title={doc.title}
          kind={kind}
          format={doc.format}
          wearsDesign={pageWearsDesign}
          baseVersion={doc.currentVersion}
          linkKey={linkKey || undefined}
          unpublished={unpublished}
          binding={binding ? (binding.design ?? null) : undefined}
          folder={folderDesign(doc.meta?.folderId ?? null, folders)}
          held={held}
          runsScripts={trust.trusted && Boolean(frame.doc?.querySelector("script"))}
          initial={designStart}
          onClose={() => setDialog(null)}
          // The threads a review holds it back with, where they are read.
          onShowReview={() => {
            setDialog(null);
            setCommentsOpen(true);
            setPane("comments");
          }}
          onApplied={(result) => {
            setDialog(null);
            if (result.deduped) setBindingRevision((n) => n + 1);
            navigate(`/d/${docId}${linkKey ? `?k=${encodeURIComponent(linkKey)}` : ""}`);
          }}
        />
      ) : null}

      {dialog === "agents" ? (
        <AgentsPanel
          docId={docId}
          kind={kind}
          version={doc.currentVersion}
          linkKey={linkKey || undefined}
          canEdit={signedIn && isDocEditor && canWrite}
          editBlocked={unpublished ? "Publish it first: until then its instructions can't be saved." : undefined}
          onEdit={() => openSource("AGENTS.md")}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "source" ? (
        <SourceEditor
          docId={docId}
          title={doc.title}
          paths={sourceTabs(kind, doc.version, sourceStart)}
          start={sourceStart}
          linkKey={linkKey || undefined}
          onClose={() => setDialog(null)}
          onSaved={(path, result) => {
            setDialog(null);
            toast.show(result.deduped ? `Nothing changed in ${path}, so there's no new version.` : `Saved ${path} as ${result.versionId}.`);
            navigate(`/d/${docId}${linkKey ? `?k=${encodeURIComponent(linkKey)}` : ""}`);
          }}
        />
      ) : null}

      {dialog === "make-template" ? (
        <MakeTemplateDialog
          doc={{ id: docId, address, title: doc.title, version: doc.currentVersion, linkKey: linkKey || undefined }}
          folders={folders}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "stats" && doc.meta ? (
        <StatsPanel
          meta={doc.meta}
          canSeeDetail={isDocEditor}
          githubRepo={repoOf(doc.meta?.sync, trail.folders)}
          emailLower={emailLower}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "rename" ? (
        // The record is live, so the tab and the trail take the new title as the server writes it; the bar moves to a new address at once.
        <RenameDialog
          docId={docId}
          title={doc.title}
          address={address}
          owner={isOwner}
          builtIn={Boolean(doc.meta?.folderId && builtInFolders(folders, platform).has(doc.meta.folderId))}
          {...renameFileProps(doc.meta ?? {}, emailLower ?? "")}
          onClose={() => setDialog(null)}
          onAddress={onAddress}
        />
      ) : null}

      {/* Fork asks for the copy's title and folder first, after a sign-up too (SPEC §21). */}
      {askingFork ? (
        <ForkDialog title={doc.title} kind={kind} folders={folders} onFork={confirmFork} onClose={cancelFork} />
      ) : null}

      {dialog === "forks" ? (
        <ForksPanel
          title={doc.title}
          forked={forked}
          isOwner={isOwner}
          signedIn={signedIn}
          lineage={lineage.lineage}
          failed={lineage.failed}
          onRefresh={lineage.refresh}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === "upload-version" && doc.meta ? (
        <UploadVersionDialog
          docId={docId}
          title={doc.title}
          headVersion={headVersion}
          trusted={trust.trusted}
          draftBy={doc.meta.draft?.updatedByEmail ?? null}
          editing={presence.peers.filter((p) => p.mode === "edit").map((p) => personName({ uid: p.uid, email: p.email, known: p.name }))}
          initialPick={droppedPick}
          base={doc.version && doc.version.versionId === headVersion ? baseFilesOf(doc.version) : undefined}
          onClose={() => setDialog(null)}
          onPublished={(result) => {
            setDialog(null);
            toast.show(versionUploadMessage(result));
            navigate(`/d/${docId}`);
          }}
        />
      ) : null}

      {dialog === "image" ? (
        <ImageExportDialog
          doc={frame.doc}
          title={doc.title}
          version={doc.currentVersion}
          user={emailLower}
          marking={doc.marking}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
