// SPDX-License-Identifier: Apache-2.0
// Everything the viewer needs to say above the document (SPEC §6a, §6c, §16).

import { Icon } from "./Icon";
import { Person } from "./Person";
import { MOVE_TO_TRASH_BUTTON, PUT_BACK_ASKED, PUT_BACK_BUTTON } from "../workspace/sync";
import { SPACE, type Kind } from "../workspace/spaces";
import type { ScriptsAgain } from "../viewer/useScriptsAgain";

/**
 * Presentational only: every decision is made in a hook, and this file just
 * renders the result. That separation is what let the viewer shrink from one
 * 1,400-line component with seventeen effects into something reviewable.
 */

export function ViewerBanners(props: {
  /**
   * Its owner reading it in the Trash (SPEC §4), and the Restore that thaws
   * it. `kind` says what it is, since a template and a design system go to
   * the same Trash as a document.
   */
  trashed?: { onRestore: () => void; kind: Kind } | null;
  /**
   * A copy made from a template, not published yet (SPEC §26): who will read
   * it once it is, and, while reading rather than editing, the ways on.
   */
  unpublished?: { publishWords: string; onEdit?: () => void; onPublish?: () => void; publishing?: boolean } | null;
  /** Its editor is editing a template, not a document made from one. */
  editingTemplate?: boolean;
  historical?: boolean;
  /**
   * What is on screen is the draft, not the published version its label
   * names. `when` is already phrased ("5m ago", "on 4 Oct 2026") or empty.
   */
  draft?: { byEmail: string; byYou: boolean; when: string; version: string } | null;
  onEdit?: () => void;

  /** Somebody else published while this reader was looking at an older version. */
  newVersion?: string | null;
  onOpenNewVersion?: () => void;
  onDismissNewVersion?: () => void;

  /** Somebody else saved the draft while this reader was editing it. */
  conflict?: { byEmail: string } | null;
  onTakeTheirs?: () => void;
  onKeepMine?: () => void;

  /**
   * The design it wears has a newer version, said to its owner and editors
   * (SPEC §25): what changed, what a review holds back, and the way to restyle.
   */
  designUpdate?: { words: string; held: string | null; onRestyle: () => void } | null;

  /**
   * A document that is not on GitHub as it is here, said to the people who can
   * put it right: what is wrong, then what to do, and where it has a place to look (SPEC §27).
   * `pull` is a conflict's pull request, its address and the words of its button, which comes before Open on GitHub ↗ to GitHub's copy.
   * `onPutBack` and `onTrash` are the two ways out for a document GitHub removed whole and that changed here since, each given only
   * to whoever may take it; `asked` once Put it back on GitHub was asked, which then says what comes next instead of its button.
   */
  sync?: {
    fact: string;
    fix: string;
    link: string | null;
    pull?: { url: string; label: string } | null;
    onPutBack?: (() => void) | null;
    onTrash?: (() => void) | null;
    asked?: boolean;
  } | null;

  /**
   * A version brought in from GitHub replaced one with open comments, which stay on it (SPEC §27).
   * `words` is the sentence and `version` the one they stayed on.
   */
  leftBehind?: { words: string; version: string; onOpen: () => void } | null;

  /** Anchors that no longer resolve against this version's text. */
  orphanedCount?: number;

  /** Set when the document is sandboxed and actually contains scripts. */
  offerTrust?: boolean;
  /**
   * Set when the blocked scripts are the only thing that would BUILD the
   * content — a deck whose slides are generated at runtime ships an empty
   * container, so there is nothing on screen at all to look partly empty.
   */
  scriptsBuildContent?: boolean;
  onOpenTrust?: () => void;
  /**
   * Its scripts ran for these teams until a newer version came in, said to the
   * owner who turned them on. Takes the place of the plain offer, which its
   * second button still opens.
   */
  scriptsAgain?: ScriptsAgain | null;
}) {
  const rows: React.ReactNode[] = [];

  // First: it is the one fact that changes what everything else here means.
  if (props.trashed) {
    rows.push(
      <div key="trashed" className="banner banner-warn" role="status">
        <span>This {SPACE[props.trashed.kind].noun.toLowerCase()} is in your Trash. Only you can open it, its links and sharing are off, and nobody can edit it until you restore it.</span>
        <button type="button" className="btn btn-sm" onClick={props.trashed.onRestore}>Restore</button>
      </div>,
    );
  }

  if (props.unpublished) {
    const { publishWords, onEdit, onPublish, publishing } = props.unpublished;
    rows.push(
      <div key="unpublished" className="banner banner-unpublished" role="status">
        <Icon name="template" size={15} />
        <span>
          Only you can see this. Fill it in, then publish. <span className="banner-aside">{publishWords}.</span>
        </span>
        {onEdit ? (
          <button type="button" className="btn btn-sm" onClick={onEdit}>
            Fill it in
          </button>
        ) : null}
        {onPublish ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={publishing}
            aria-busy={publishing}
            title={publishWords}
            onClick={onPublish}
          >
            Publish
          </button>
        ) : null}
      </div>,
    );
  }

  if (props.editingTemplate) {
    rows.push(
      <div key="template" className="banner" role="status">
        <Icon name="template" size={15} />
        <span>You're editing the template itself. Documents already made from it don't change.</span>
      </div>,
    );
  }

  if (props.historical) {
    rows.push(
      <div key="historical" className="banner" role="status">
        <span>This is an archived version. Its content and feedback are read-only.</span>
        <button type="button" className="btn btn-sm" onClick={props.onOpenNewVersion}>Open latest</button>
      </div>,
    );
  }

  if (props.draft) {
    const { byEmail, byYou, when, version } = props.draft;
    rows.push(
      // First, because it is a fact about everything else on the page: an
      // editor reads the work in progress, and nothing else in the frame says
      // that it is not what everybody else sees.
      <div key="draft" className="banner" role="status">
        <Icon name="edit" size={15} />
        <span>
          You're reading unpublished edits, last saved by {byYou ? "you" : <Person email={byEmail} />}
          {when ? ` ${when}` : ""}. Everyone else still sees {version} until they're saved as a
          new version.
        </span>
        {props.onEdit ? (
          <button type="button" className="btn btn-sm" onClick={props.onEdit}>
            Edit
          </button>
        ) : null}
      </div>,
    );
  }

  if (props.newVersion) {
    rows.push(
      <div key="version" className="banner" role="status">
        <Icon name="doc" size={15} />
        <span>A newer version has been published.</span>
        <button type="button" className="btn btn-sm" onClick={props.onOpenNewVersion}>
          Open {props.newVersion}
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={props.onDismissNewVersion}>
          Stay here
        </button>
      </div>,
    );
  }

  if (props.designUpdate) {
    const { words, held, onRestyle } = props.designUpdate;
    rows.push(
      // An offer, never an action: a document keeps its look until somebody restyles it.
      <div key="design" className="banner" role="status">
        <Icon name="design" size={15} />
        <span>
          {words}
          {held ? <span className="banner-aside"> You can restyle it {held}.</span> : null}
        </span>
        <button type="button" className="btn btn-sm" onClick={onRestyle}>
          Restyle
        </button>
      </div>,
    );
  }

  if (props.conflict) {
    rows.push(
      // Last-writer-wins, never auto-clobbered. Silence keeps YOUR work: the
      // destructive option has to be chosen, not defaulted into.
      <div key="conflict" className="banner banner-warn" role="alert">
        <Icon name="edit" size={15} />
        <span><Person email={props.conflict.byEmail} /> saved a change while you were editing.</span>
        <button type="button" className="btn btn-sm" onClick={props.onTakeTheirs}>
          Load theirs
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={props.onKeepMine}>
          Keep mine
        </button>
      </div>,
    );
  }

  if (props.sync) {
    rows.push(
      <div key="sync" className="banner banner-warn" role="status">
        <Icon name="alert" size={15} />
        <span>
          {props.sync.fact}
          {props.sync.fix ? ` ${props.sync.fix}` : ""}
        </span>
        {/* A conflict's pull request first, what its fix asks about; then GitHub's copy, to weigh closing it against. */}
        {props.sync.pull ? (
          <a className="btn btn-sm" href={props.sync.pull.url} target="_blank" rel="noreferrer">
            {props.sync.pull.label}
          </a>
        ) : null}
        {props.sync.link ? (
          <a className="btn btn-sm" href={props.sync.link} target="_blank" rel="noreferrer">
            Open on GitHub ↗
          </a>
        ) : null}
        {props.sync.asked ? <span className="banner-aside">{PUT_BACK_ASKED}</span> : props.sync.onPutBack ? (
          <button type="button" className="btn btn-sm" onClick={props.sync.onPutBack}>
            {PUT_BACK_BUTTON}
          </button>
        ) : null}
        {props.sync.onTrash ? (
          <button type="button" className="btn btn-quiet btn-sm" onClick={props.sync.onTrash}>
            {MOVE_TO_TRASH_BUTTON}
          </button>
        ) : null}
      </div>,
    );
  }

  if (props.leftBehind) {
    const { words, version, onOpen } = props.leftBehind;
    rows.push(
      <div key="left-behind" className="banner" role="status">
        <Icon name="comment" size={15} />
        <span>{words}</span>
        <button type="button" className="btn btn-sm" onClick={onOpen}>
          Open {version}
        </button>
      </div>,
    );
  }

  if (props.orphanedCount) {
    rows.push(
      // Reported rather than hidden: a comment whose passage was edited away
      // still has to be readable, or the feedback is simply lost.
      <div key="orphaned" className="banner" role="status">
        <Icon name="comment" size={15} />
        <span>
          {props.orphanedCount} comment{props.orphanedCount === 1 ? "" : "s"} no longer
          {props.orphanedCount === 1
            ? " matches the text it was written about. It is still in the panel."
            : " match the text they were written about. They are still in the panel."}
        </span>
      </div>,
    );
  }

  if (props.scriptsAgain) {
    const { teams, busy, onAgain } = props.scriptsAgain;
    rows.push(
      <div key="trust" className="banner banner-warn" role="status">
        <Icon name="shield" size={15} />
        <span>Its scripts ran for {teams} until a new version came in. Check this one, then run them again.</span>
        <button type="button" className="btn btn-sm" disabled={busy} aria-busy={busy} onClick={onAgain}>
          Run them for {teams}
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={props.onOpenTrust}>
          Other choices
        </button>
      </div>,
    );
  } else if (props.offerTrust) {
    rows.push(
      <div key="trust" className="banner banner-warn" role="status">
        <Icon name="shield" size={15} />
        {/* Two sentences, because they describe two different screens. "Parts
            of it may look empty" is misleading in front of a document that is
            entirely empty — the reader is looking at nothing and being told to
            expect something, which reads as the app being broken rather than
            as a decision they can undo. */}
        <span>
          {props.scriptsBuildContent
            ? "This document builds its content with scripts, and they are blocked, so there is nothing to show yet."
            : "This document's scripts are blocked, so parts of it may look empty."}
        </span>
        <button type="button" className="btn btn-sm" onClick={props.onOpenTrust}>
          Review
        </button>
      </div>,
    );
  }

  // An expiry is deliberately NOT here. It was, for every future date, and a
  // document set to expire next year carried a banner for eleven months. It
  // is the chip beside the version now (`ExpiryChip`), which explains itself
  // on hover or tap and never takes a row from the document.

  if (rows.length === 0) return null;
  return <div className="viewer-banners">{rows}</div>;
}
