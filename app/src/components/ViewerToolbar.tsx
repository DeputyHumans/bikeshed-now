// SPDX-License-Identifier: Apache-2.0
// The viewer's action row (SPEC §7).

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wordmark } from "../brand/Wordmark";
import { expiringSoon, isExpired } from "../expiry";
import { useIsCondensed, useMediaQuery } from "../hooks/useMediaQuery";
import { breadcrumbFor } from "../workspace/tree";
import { SPACE, type Kind } from "../workspace/spaces";
import { AccountMenu } from "./AccountMenu";
import { Breadcrumb } from "./Breadcrumb";
import { ExpiryChip, expiryWords } from "./ExpiryChip";
import { ForkChip } from "./ForkChip";
import { SyncChip } from "./SyncChip";
import type { ChipWords } from "../workspace/sync";
import { Icon, type IconName } from "./Icon";
import { MoreMenu } from "./MoreMenu";
import { PresenceBar } from "./PresenceBar";
import { useToast } from "./Toast";
import { AgentButton, handoffEntries } from "../agent/AgentButton";
import { AgentPicker } from "../agent/AgentPicker";
import { useHandoff, type Handoff } from "../agent/send";
import type { MenuEntry } from "./Menu";
import type { Lineage } from "../forks";
import type { Peer } from "../presence";
import type { DocMeta, FolderMeta, Visibility } from "../types";
import { EXPLORER_ID, useExplorer } from "../viewer/explorer";
import { useHomeTo } from "../viewer/homeLink";

export type PhoneAction = "use" | "edit" | "share" | "fork" | "slides" | "present";

/**
 * The ⋮ menu less what the bar already shows as a button: Share for its
 * members, Fork for everyone else, and on a phone whatever its row has room
 * for. The menu lists both for everyone they apply to, because only the bar
 * knows which it drew (ADR 0057).
 */
export function withoutShown(entries: MenuEntry[], shown: readonly string[]): MenuEntry[] {
  return shown.length === 0 ? entries : entries.filter((entry) => !shown.includes(entry.id));
}

/**
 * The first thing in the bar, before the way home and the title: the list of
 * every document you can read, beside this one (SPEC §13 "The explorer").
 * Drawn only for a signed-in account that is reading; the editor's bar has none.
 */
function ExplorerToggle() {
  const explorer = useExplorer();
  if (!explorer.available) return null;
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm explorer-toggle"
      aria-label="Explorer"
      aria-expanded={explorer.open}
      aria-controls={EXPLORER_ID}
      title={explorer.open ? "Hide the explorer" : "Show the explorer beside this one"}
      onClick={explorer.toggle}
    >
      <Icon name="explorer" size={15} />
    </button>
  );
}

/**
 * What a phone's second row has room for, and what waits in the menu.
 *
 * A row of 44 px targets beside the Document/Comments control holds three actions
 * and More at 360 px, and two and More below it, so something has to give. On a
 * document that is Present, the rarest thing to do on a phone; on a deck it is
 * Edit, because moving between slides and presenting them is what a deck is for.
 * `slots` counts More. Exported for the table in its test: jsdom lays out nothing,
 * and the order is the part with the edge cases.
 */
export function phoneActions({
  slots,
  canEdit,
  canShare,
  canFork,
  hasSlides,
  canUse = false,
}: {
  slots: number;
  canEdit: boolean;
  canShare: boolean;
  canFork: boolean;
  hasSlides: boolean;
  /** A template's or a design system's page, whose labelled primary action is Use, first in the row (SPEC §25, §26). */
  canUse?: boolean;
}): { row: PhoneAction[]; menu: PhoneAction[] } {
  const reach: PhoneAction | null = canShare ? "share" : canFork ? "fork" : null;
  const edit: PhoneAction | null = canEdit ? "edit" : null;
  const order = [
    canUse ? ("use" as const) : null,
    ...(hasSlides ? ["slides", "present", reach, edit] : [edit, reach, "present"]),
  ].filter((a): a is PhoneAction => a !== null);
  return { row: order.slice(0, slots - 1), menu: order.slice(slots - 1) };
}

/**
 * Below 1100px the secondary actions go icon-only: the LABEL is hidden, never
 * the accessible name. `aria-label` and the tooltip both stay, so the button is
 * identical to a screen reader at every width.
 *
 * Trust and Edit keep their labels down to a phone, because both CHANGE WHAT THE
 * DOCUMENT DOES, and an unlabelled icon is not something to hand a consequential
 * action to. On a phone fitting outranks that: Edit goes icon-only with its name
 * intact, and the trust offer is left to the banner that says it in words.
 */
function Action({
  icon,
  label,
  keepLabel,
  iconOnly,
  onClick,
  pressed,
  disabled,
  title,
}: {
  icon: IconName;
  label: string;
  keepLabel?: boolean;
  /** An icon at every width, named by aria-label and its tooltip, which then says the name too. */
  iconOnly?: boolean;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      className={keepLabel ? "btn btn-sm btn-keep-label" : "btn btn-sm"}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      title={title ?? label}
      onClick={onClick}
    >
      <Icon name={icon} size={15} />
      {iconOnly ? null : <span className="btn-label">{label}</span>}
    </button>
  );
}

export function ViewerToolbar({
  title,
  folderId,
  folders,
  kind = "document",
  signedIn = true,
  versionLabel,
  design,
  onDetails,
  expiresAt,
  sync,
  expiryOf = "document",
  expiryLevel,
  onExpiry,
  peers,
  following,
  onToggleFollow,
  othersShown,
  onToggleOthers,
  readers,
  commentsOpen,
  onToggleComments,
  canEdit,
  editing,
  onToggleEdit,
  canShare,
  onShare,
  onFork,
  forking,
  forked,
  forkCount,
  lineage,
  onOpenForks,
  offerTrust,
  onOpenTrust,
  hasSlides,
  railOpen,
  onToggleRail,
  onOverview,
  onPresent,
  onPrint,
  menuEntries,
  pane,
  onPane,
  singleColumn,
  handoff,
  onUseTemplate,
  onUseDesign,
  forkLabel = "Fork",
  onRename,
}: {
  /**
   * "Send to your agent", for every reader: a button with a caret that chooses
   * the agent, and in a condensed bar two entries in the menu (SPEC §26, ADR 0050).
   */
  handoff?: Handoff;
  /** On a template's page: its chip, and Use as the labelled primary action. */
  onUseTemplate?: () => void;
  /** On a design system's page, for every reader: Use this design system as the labelled primary action, where Use this template is on a template's (SPEC §25). */
  onUseDesign?: () => void;
  /** What Fork is called here: "Copy the template" on a template's page. */
  forkLabel?: string;
  /** For the document's owner and editors: the title becomes a button that renames it, and ⋮ holds Rename… (SPEC §13). */
  onRename?: () => void;
  title: string;
  /** The folder holding this document, for the trail back out of it. */
  folderId: string | null;
  folders: FolderMeta[];
  /** Its space, whose root the trail starts at (SPEC §26). */
  kind?: Kind;
  /** Signed out, the trail's root is the landing page: there is no workspace to go back to. */
  signedIn?: boolean;
  versionLabel: string;
  /** The design it wears, for its editors: a chip that opens Design… on what it suggests (SPEC §25). */
  design?: { title: string; onOpen: () => void } | null;
  /** The chip's tap: the document's details. Absent, the chip is only a label. */
  onDetails?: () => void;
  /** Where it stands with GitHub, for every reader; absent for a document with no marker. */
  sync?: ChipWords | null;
  /** When the content stops being served; null or absent for never. */
  expiresAt?: DocMeta["expiresAt"] | number | null;
  /** Whose date that is: the document's, or the folder link this reader came through. */
  expiryOf?: "document" | "folder-link";
  /** The document's own level, which decides what its date will do. */
  expiryLevel?: Visibility | null;
  /** The owner's tap on the expiry chip. The toolbar does not know which dialog it opens. */
  onExpiry?: () => void;
  peers: Peer[];
  following: string | null;
  onToggleFollow: (uid: string) => void;
  /** Whether comments and others' activity are drawn, and the eye that switches it (PresenceBar). */
  othersShown?: boolean;
  onToggleOthers?: () => void;
  /** Readers who are not members, with the document open now, for a member (ADR 0061). */
  readers?: number;
  commentsOpen: boolean;
  /** Absent for a reader who came through a folder's link: they have no threads to open. */
  onToggleComments?: () => void;
  canEdit: boolean;
  editing: boolean;
  onToggleEdit: () => void;
  /** Owner-only, matching who the server lets change an ACL. */
  canShare: boolean;
  onShare: () => void;
  /** Fork, for a reader who is not the owner. The owner's is in the menu. */
  onFork?: () => void;
  forking?: boolean;
  forked?: boolean;
  /** Forks made from this document; passed for its owner only. */
  forkCount?: number;
  lineage?: Lineage | null;
  /** Absent: no fork chip at all. */
  onOpenForks?: () => void;
  offerTrust: boolean;
  onOpenTrust: () => void;
  /** True once the document turns out to have slides to move between. */
  hasSlides: boolean;
  railOpen: boolean;
  onToggleRail: () => void;
  onOverview: () => void;
  onPresent: () => void;
  /** Absent: no Print button. */
  onPrint?: () => void;
  menuEntries: MenuEntry[];
  pane: "doc" | "comments";
  onPane: (pane: "doc" | "comments") => void;
  singleColumn: boolean;
}) {
  const condensed = useIsCondensed();
  const roomy = useMediaQuery("(min-width: 360px)");
  const wide = useMediaQuery("(min-width: 601px)");
  const navigate = useNavigate();
  const toast = useToast();
  const agent = useHandoff();
  const [choosingAgent, setChoosingAgent] = useState(false);
  const slots = wide ? 6 : roomy ? 4 : 3;
  const { row, menu } = phoneActions({
    slots,
    canEdit,
    canShare,
    canFork: Boolean(onFork),
    hasSlides,
    canUse: Boolean(onUseTemplate ?? onUseDesign),
  });
  // Share holds the slot for its members and Fork for everyone else (SPEC §21); on a phone, only while the row has room for it.
  const reach = canShare ? "share" : onFork ? "fork" : null;
  const more = withoutShown(menuEntries, reach && (!condensed || row.includes(reach)) ? [reach] : []);
  // Signed out there is no Documents to go to, but Templates and Design
  // systems are public pages of their own (SPEC §26).
  const rootTo = signedIn || kind !== "document" ? SPACE[kind].root : "/";
  // The mark stands in for the header's wordmark on a phone, and leads where it does (SPEC §13).
  const home = useHomeTo();

  const editAction = (
    <Action
      icon="edit"
      label={editing ? "Stop editing" : "Edit"}
      keepLabel
      pressed={editing}
      onClick={onToggleEdit}
    />
  );
  const slidesAction = (
    <Action
      icon="slides"
      label="Slides"
      onClick={onToggleRail}
      pressed={railOpen}
      title={railOpen ? "Hide the slide list" : "Show the slide list"}
    />
  );
  const presentAction = <Action icon="present" label="Present" onClick={onPresent} />;
  const shareAction = <Action icon="share" label="Share" onClick={onShare} />;
  const forkAction = onFork ? (
    <Action
      icon="fork"
      label={forkLabel}
      title="Make your own copy. The author sees that it was forked."
      onClick={onFork}
      disabled={forking}
    />
  ) : null;
  const useAction = onUseTemplate ? (
    <button type="button" className="btn btn-primary btn-sm btn-keep-label" aria-label="Use this template" onClick={onUseTemplate}>
      <Icon name="template" size={15} />
      <span className="btn-label">Use this template</span>
    </button>
  ) : onUseDesign ? (
    <button type="button" className="btn btn-primary btn-sm btn-keep-label" aria-label="Use this design system" onClick={onUseDesign}>
      <Icon name="design" size={15} />
      <span className="btn-label">Use this design system</span>
    </button>
  ) : null;
  // An icon at every width, its name and tooltip kept: its label took the room
  // the people present need.
  const sendAction = handoff ? (
    <AgentButton
      handoff={handoff}
      className="btn btn-sm"
      iconOnly
      title={(app, label) =>
        app ? `${label}: open ${app.label} with what it needs to work on this` : `${label}: copy what your agent needs to work on this`
      }
    />
  ) : null;
  const agentPicker =
    handoff && choosingAgent ? <AgentPicker controls={agent} handoff={handoff} onClose={() => setChoosingAgent(false)} /> : null;
  const templateChip = onUseTemplate ? (
    <span className="chip kind-chip" title="A template: use it to make a document of your own">
      <Icon name="template" size={12} />
      <span className="kind-chip-label">Template</span>
    </span>
  ) : null;
  const paneToggle = onToggleComments ? (
    singleColumn ? (
      <div className="pane-toggle" role="group" aria-label="Show">
        <button type="button" aria-pressed={pane === "doc"} onClick={() => onPane("doc")}>
          Document
        </button>
        <button
          type="button"
          aria-pressed={pane === "comments"}
          onClick={() => onPane("comments")}
        >
          Comments
        </button>
      </div>
    ) : (
      <Action icon="comment" label="Comments" pressed={commentsOpen} onClick={onToggleComments} />
    )
  ) : null;

  if (condensed) {
    const elements: Record<PhoneAction, React.ReactNode> = {
      use: useAction,
      edit: editAction,
      share: shareAction,
      fork: forkAction,
      slides: slidesAction,
      present: presentAction,
    };
    const expiry = expiryWords(expiresAt ?? null, expiryOf, onExpiry !== undefined, expiryLevel);
    const urgent = isExpired(expiresAt ?? null) || expiringSoon(expiresAt ?? null);
    const onMenu: Partial<Record<PhoneAction, MenuEntry>> = {
      ...(onUseTemplate ? { use: { id: "m-use", label: "Use this template", onSelect: onUseTemplate } } : onUseDesign ? { use: { id: "m-use", label: "Use this design system", onSelect: onUseDesign } } : {}),
      edit: { id: "m-edit", label: editing ? "Stop editing" : "Edit", onSelect: onToggleEdit },
      slides: { id: "m-slides", label: railOpen ? "Hide the slide list" : "Show the slide list", onSelect: onToggleRail },
      present: { id: "m-present", label: "Present", onSelect: onPresent },
    };
    // What the chips and the buttons with no room say elsewhere. Share and Fork
    // are already in the menu, for every reader they apply to.
    const entries: MenuEntry[] = [
      // The chip the bar has no room for, said where the version is.
      ...(onUseTemplate ? [{ id: "h-template", label: "Template", heading: true as const }] : []),
      { id: "h-version", label: versionLabel, heading: true },
      ...(expiry && !urgent
        ? [{ id: "expiry", label: expiry.label, onSelect: onExpiry ?? (() => toast.show(expiry.explanation)) }]
        : []),
      ...menu.flatMap((action) => onMenu[action] ?? []),
      ...(hasSlides ? [{ id: "m-all-slides", label: "All slides", onSelect: onOverview }] : []),
      ...(handoff ? handoffEntries(agent, handoff, { id: "m-send", onPickAnother: () => setChoosingAgent(true) }) : []),
      // The chip that opens the forks has no room here. Nothing to show, no entry: a document neither a fork nor forked.
      ...(onOpenForks && (forked || (forkCount ?? 0) > 0)
        ? [{
            id: "m-forks",
            // The chip's dot says this above a phone's width, in words to anyone who cannot see it.
            label: lineage?.ancestors[0]?.changed ? "Forks… (the original has changed)" : "Forks…",
            onSelect: onOpenForks,
          }]
        : []),
      { id: "sep-phone", separator: true },
      ...more,
    ];
    // The folder trail, which the bar has no room to draw. A reader who followed a
    // link has to be able to reach the folder holding the document from here too.
    const goTo: MenuEntry[] = signedIn
      ? [
          { id: "h-go", label: "Go to", heading: true },
          { id: "go-space", label: SPACE[kind].name, onSelect: () => navigate(rootTo) },
          ...breadcrumbFor(folderId, folders).map((folder) => ({
            id: `go-${folder.folderId}`,
            label: folder.name,
            onSelect: () => navigate(`/folder/${folder.folderId}`),
          })),
          { id: "sep-go", separator: true },
        ]
      : [];

    return (
      <div className="viewer-toolbar">
        <ExplorerToggle />
        <Link to={home} className="viewer-home" aria-label="Bikeshed home">
          <Wordmark variant="mark" />
        </Link>
        <div className="viewer-title">
          <Breadcrumb folderId={folderId} folders={folders} current={title} kind={kind} rootTo={rootTo} onRename={onRename} />
        </div>
        {/* The one chip that stays: a date in its last week is worth the room. */}
        {urgent ? <ExpiryChip expiresAt={expiresAt ?? null} onOpen={onExpiry} of={expiryOf} level={expiryLevel} /> : null}
        {sync ? <SyncChip words={sync} /> : null}
        <div className="viewer-account">
          <AccountMenu extra={goTo} />
        </div>
        <PresenceBar peers={peers} readers={readers} following={following} onToggleFollow={onToggleFollow} othersShown={othersShown} onToggleOthers={onToggleOthers} />
        <div className="viewer-toolbar-actions">
          {paneToggle}
          {row.map((action) => (
            <span key={action} className="viewer-action">
              {elements[action]}
            </span>
          ))}
          <MoreMenu entries={entries} />
        </div>
        {agentPicker}
      </div>
    );
  }

  return (
    <div className="viewer-toolbar">
      <ExplorerToggle />
      {/* The title, with everything above it made walkable. A document opened
          from a link used to be a dead end: its folder was named nowhere, and
          the only way back to the workspace was the browser's back button. */}
      <div className="viewer-title">
        <Breadcrumb folderId={folderId} folders={folders} current={title} kind={kind} rootTo={rootTo} onRename={onRename} />
      </div>
      {onDetails ? (
        <button
          type="button"
          className="chip mono version-chip"
          onClick={onDetails}
          title="Details: how long it is, when it was made and updated, and every version"
        >
          {versionLabel}
        </button>
      ) : (
        <span className="chip mono">{versionLabel}</span>
      )}
      {/* Beside the version rather than a banner above the document: a date
          is a fact about this document, and for most of its life not an
          urgent one. */}
      <ExpiryChip expiresAt={expiresAt ?? null} onOpen={onExpiry} of={expiryOf} level={expiryLevel} />
      {sync ? <SyncChip words={sync} /> : null}
      {onOpenForks ? (
        <ForkChip
          forked={forked === true}
          forkCount={forkCount ?? 0}
          lineage={lineage ?? null}
          onOpen={onOpenForks}
        />
      ) : null}
      {templateChip}
      {design ? (
        <button type="button" className="chip design-chip" onClick={design.onOpen} aria-haspopup="dialog" title="Change the design it wears">
          Design: {design.title} <span aria-hidden="true">▾</span>
        </button>
      ) : null}

      <PresenceBar peers={peers} readers={readers} following={following} onToggleFollow={onToggleFollow} othersShown={othersShown} onToggleOthers={onToggleOthers} />

      <div className="viewer-toolbar-actions">
        {useAction}

        {paneToggle}

        {offerTrust ? (
          <Action icon="shield" label="Scripts blocked" keepLabel onClick={onOpenTrust} />
        ) : null}

        {canEdit ? editAction : null}

        {/* Promoted out of the overflow menu deliberately. Sharing a document
            with the people who should review it IS the product's loop, and a
            reader who has just published looks for it by name — "I don't see a
            share button" is what a hidden one produces.

            It does NOT keep its label below 1100px: that set is for actions
            which change what the document IS, and sharing changes who can see
            it. */}
        {/* Fork takes the slot Share fills for an owner, and only for somebody
            who is not one. Forking is the reader's way to make a document
            theirs — the owner already has it — so the two never stand side
            by side and no reader's bar is wider than an owner's. The owner forks
            from the menu. */}
        {canShare ? shareAction : forkAction}

        {/* Both appear only for a document that HAS slides, so an ordinary
            document's toolbar is unchanged. */}
        {hasSlides ? slidesAction : null}
        {hasSlides ? (
          <Action
            icon="grid"
            label="All slides"
            onClick={onOverview}
            title="See every slide at once (O)"
          />
        ) : null}
        {presentAction}
        {/* Out of the More menu because a reader who wants a PDF looks for it
            by name, and finding it under Download meant opening a menu first. */}
        {onPrint ? (
          <Action icon="print" label="Print" title="Print or save as PDF" onClick={onPrint} />
        ) : null}
        {sendAction}
        <MoreMenu entries={more} />
      </div>
    </div>
  );
}
