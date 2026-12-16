// SPDX-License-Identifier: Apache-2.0
// Private, unlisted, or public — and until when — as a section of Share (SPEC §17).

import { useState } from "react";
import { GuideLink } from "./GuideLink";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";
import { useToast } from "./Toast";
import { folderShareUrl, setFolderVisibility, setVisibility, shareUrl, type VisibilityState } from "../visibility";
import { endOfDayMs, expiryLabel, isExpired, sharingLabel, toDateInput } from "../expiry";
import type { Readership } from "../templates";
import type { InheritedReach, Visibility } from "../types";

/**
 * Each option says what it means in terms of WHO, not in terms of a setting
 * name. "Unlisted" tells a person nothing; "anyone with the link, signed in or
 * not" tells them exactly what they are agreeing to.
 */
type Option = {
  value: Visibility;
  title: string;
  describes: string;
  icon: "lock" | "eye" | "globe";
};

const OPTIONS: Option[] = [
  {
    value: "private",
    title: "Private",
    describes: "Only you and the people you share it with.",
    icon: "lock",
  },
  {
    value: "unlisted",
    title: "Anyone with the link",
    describes:
      "Readable without an account, by anyone holding the link. Not indexed by search engines.",
    icon: "eye",
  },
  {
    value: "public",
    title: "Public",
    describes:
      "Readable by anyone and listed in the sitemap. Search engines may index it, and AI crawlers may read it or train on it.",
    icon: "globe",
  },
];

/**
 * A folder's options say what they reach, because that is the surprise: not
 * the folder, but everything in it, at every depth, including what somebody
 * else filed there and what is filed tomorrow (SPEC §17 "A folder's reach").
 */
const FOLDER_OPTIONS: Option[] = [
  {
    value: "private",
    title: "Private",
    describes: "Only you and the people you share it with.",
    icon: "lock",
  },
  {
    value: "unlisted",
    title: "Anyone with the link",
    describes:
      "Everything in this folder and its subfolders can be read without an account by anyone holding the link. Not indexed by search engines.",
    icon: "eye",
  },
  {
    value: "public",
    title: "Public",
    describes:
      "Everything in this folder and its subfolders can be read by anyone and is listed in the sitemap. Search engines may index it, and AI crawlers may read it or train on it.",
    icon: "globe",
  },
];

/**
 * Where a document's wider audience comes from. First the folder it is filed
 * in, said by `readership`, the function the notice after its first publish
 * uses, so the two never disagree; then each folder above whose link or level
 * reached it, as the server lists them. A live link or level is already in
 * the first line, so of those only what has ended is added.
 */
function ReachNote({ reach, filed }: { reach: InheritedReach[]; filed?: Readership }) {
  const headline = filed && filed.level !== "private" ? filed : null;
  const live = (r: InheritedReach) => r.expiresAt === null || !isExpired(r.expiresAt);
  const said = headline !== null && (headline.level === "public" || headline.level === "unlisted");
  const lines = said ? reach.filter((r) => !live(r)) : reach;
  if (!headline && lines.length === 0) return null;
  // Until the last of the folders that open it at that level stops doing so; never, if one never does.
  const opening = said ? reach.filter((r) => live(r) && r.visibility === headline.level) : [];
  const ends = opening.length > 0 && opening.every((r) => r.expiresAt !== null) ? sharingLabel(Math.max(...opening.map((r) => r.expiresAt as number))) : null;
  return (
    <ul className="reach-list" aria-label="Shared through its folders">
      {headline ? (
        <li className="field-hint" data-readership={headline.level}>
          <Icon name={headline.icon} /> <strong>{headline.label}</strong>: {headline.words} can read it{ends ? ` (${ends.toLowerCase()})` : ""}. Change that on the folder.
        </li>
      ) : null}
      {lines.map((r) => {
        const ended = r.expiresAt !== null && isExpired(r.expiresAt);
        const who = r.visibility === "public" ? "Anyone can read it" : "Anyone with the folder’s link can read it";
        const until = sharingLabel(r.expiresAt);
        return (
          <li key={r.folderId} className="field-hint" data-ended={ended || undefined}>
            <Icon name={r.visibility === "public" ? "globe" : "eye"} />{" "}
            {ended
              ? `“${r.path}” was shared ${r.visibility === "public" ? "publicly" : "by link"} until its date passed. That no longer reaches this document.`
              : `${who} through “${r.path}”${until ? ` (${until.toLowerCase()})` : ""}. Change that on the folder.`}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A section rather than a dialog of its own. It was one — "Who can see it…",
 * a second menu entry beside "Share…" — and the two asked one question from
 * two places, with the second found only by reading the overflow menu. The
 * share dialog holds it now, under the people. A folder has it too, without
 * open editing: what a folder's level opens is read-only, and its expiry ends
 * only that.
 */
/** The level as it reads to someone who did not choose it: what it lets in, said once. */
const READS_AS: Record<Visibility, string> = {
  private: "Only the people listed above can read it.",
  unlisted: "Anyone with the link can read it, without an account.",
  public: "Anyone can read it, and search engines may list it.",
};

/**
 * Who can see it in general, for someone it is shared with who may not change
 * that: its level, its link to copy, its date, and the folders that reach it,
 * on one short block. Changing any of it is its owner's (SPEC §2, §17).
 */
function GeneralAccess({
  isFolder,
  state,
  link,
  inheritedReach,
  filed,
  ownerEmail,
}: {
  isFolder: boolean;
  state: VisibilityState;
  link: string;
  inheritedReach: InheritedReach[];
  filed?: Readership;
  ownerEmail?: string;
}) {
  const toast = useToast();
  const option = (isFolder ? FOLDER_OPTIONS : OPTIONS).find((o) => o.value === state.visibility) ?? OPTIONS[0];
  const ends = state.expiresAt !== null ? (isFolder ? sharingLabel(state.expiresAt) : expiryLabel(state.expiresAt, Date.now(), state.visibility)) : null;
  return (
    <section aria-labelledby="visibility-heading" className="visibility-section" data-read-only="">
      <div className="visibility-heading">
        <h3 id="visibility-heading">Who can see it</h3>
        <GuideLink guide="sharing" />
      </div>
      <p className="visibility-summary">
        <Icon name={option.icon} /> <strong>{option.title}</strong>. {READS_AS[state.visibility]}
        {!isFolder && state.publicEdit && state.visibility !== "private" ? " Anyone with an account can edit it." : ""}
      </p>
      {state.visibility !== "private" ? (
        <div className="link-row">
          <input readOnly value={link} aria-label="Share link" />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              toast.show("Link copied");
            }}
          >
            <Icon name="copy" />
            Copy
          </button>
        </div>
      ) : null}
      {ends ? <p className="field-hint">{ends}</p> : null}
      {!isFolder ? <ReachNote reach={inheritedReach} filed={filed} /> : null}
      <p className="field-hint">{ownerEmail ? `Only ${ownerEmail} can change this.` : "Only its owner can change this."}</p>
    </section>
  );
}

export function VisibilitySection({
  target,
  current,
  inheritedReach = [],
  filed,
  syncWarning,
  readOnly = false,
  ownerEmail,
  onChanged,
}: {
  /** A document's `address` is what its link names; its id is what changes are sent for. */
  target: { kind: "doc" | "folder"; id: string; address?: string };
  current: VisibilityState;
  /** Folders above whose link or public level reaches this one, from GET /access. */
  inheritedReach?: InheritedReach[];
  /** Who reads a document through the folder it is filed in, as its first publish said (`readership`). */
  filed?: Readership;
  /** On a synced root whose repository is public or internal: why its level has to stay (SPEC §27). */
  syncWarning?: string;
  /** Shown to someone it is shared with who is not its owner: one line, the link, nothing to change. */
  readOnly?: boolean;
  ownerEmail?: string;
  onChanged: (next: VisibilityState) => void;
}) {
  const isFolder = target.kind === "folder";
  const toast = useToast();
  const [state, setState] = useState(current);
  const [busy, setBusy] = useState(false);

  /**
   * The level and open editing go every time; the date only when it is the
   * thing being changed.
   *
   * The server reads a missing open-editing flag as off, so both of those are
   * read from `state` when they are not the one changing. The date is the
   * opposite: a body that names none keeps the stored one (SPEC §2), and a
   * date that has passed is refused, so echoing it back from `state` would make
   * every other change fail once the date had gone by.
   */
  const apply = async (
    visibility: Visibility,
    publicEdit: boolean,
    expiresAt?: number | null,
  ) => {
    setBusy(true);
    try {
      const next = isFolder
        ? await setFolderVisibility(target.id, visibility, expiresAt)
        : await setVisibility(target.id, visibility, publicEdit, expiresAt);
      setState(next);
      onChanged(next);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const link = isFolder ? folderShareUrl(target.id, state) : shareUrl(target.address || target.id, state);
  const openFolders = inheritedReach.filter((r) => r.expiresAt === null || !isExpired(r.expiresAt));
  if (readOnly) {
    return <GeneralAccess isFolder={isFolder} state={state} link={link} inheritedReach={inheritedReach} filed={filed} ownerEmail={ownerEmail} />;
  }

  return (
    <section aria-labelledby="visibility-heading" className="visibility-section">
      {/* The options only move once the server has answered, so until then
          this is what says the click registered. Beside the heading, not in
          it, so it never becomes part of the section's name. */}
      <div className="visibility-heading">
        <h3 id="visibility-heading">Who can see it</h3>
        {busy ? <Spinner label="Saving" /> : null}
        <GuideLink guide="sharing" />
      </div>
      <div className="visibility-options">
        {(isFolder ? FOLDER_OPTIONS : OPTIONS).map((option) => (
          <label
            key={option.value}
            className="visibility-option"
            data-selected={state.visibility === option.value}
          >
            <input
              type="radio"
              name="visibility"
              value={option.value}
              checked={state.visibility === option.value}
              disabled={busy}
              onChange={() => void apply(option.value, state.publicEdit)}
            />
            <Icon name={option.icon} />
            <span>
              <strong>{option.title}</strong>
              <span className="visibility-desc" style={{ display: "block" }}>
                {option.describes}
              </span>
            </span>
          </label>
        ))}
      </div>

      {state.visibility !== "private" ? (
        <>
          <div className="link-row">
            <input readOnly value={link} aria-label="Share link" />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                void navigator.clipboard?.writeText(link);
                toast.show("Link copied");
              }}
            >
              <Icon name="copy" />
              Copy
            </button>
          </div>

          {isFolder ? (
            <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
              That includes documents other people filed here, and anything
              filed here later. Readers get the documents only: commenting and
              editing still need you to share with them by name.
            </p>
          ) : (
          <div className="checkbox-row" style={{ marginTop: "var(--s-3)" }}>
            <input
              id="public-edit"
              type="checkbox"
              checked={state.publicEdit}
              disabled={busy}
              onChange={(e) => void apply(state.visibility, e.target.checked)}
            />
            <label htmlFor="public-edit">
              <strong>Let anyone with an account edit this</strong>
              <span className="field-hint" style={{ display: "block" }}>
                {/* Stated plainly, because this is the setting people misread.
                    "Anyone" here never means anonymous: every comment, highlight
                    and edit still requires a signed-in account, on every
                    document, whatever this box says. */}
                Editing always requires signing in. Readers without an account
                can read, and nothing else — that does not change.
              </span>
            </label>
          </div>
          )}
        </>
      ) : null}

      {state.visibility !== "private" ? (
        <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
          Making this private again takes up to five minutes to reach everyone,
          because published content is cached. Anyone already reading it keeps
          the copy they have.
        </p>
      ) : null}

      {isFolder && syncWarning ? (
        <p className="field-hint" data-sync-warning="">
          <Icon name="alert" /> {syncWarning}
        </p>
      ) : null}

      {!isFolder ? <ReachNote reach={inheritedReach} filed={filed} /> : null}

      {/* A date makes a shared document or folder private (SPEC §17), so on
          one that is private already it does nothing worth setting — unless
          one is set and needs clearing. */}
      {state.visibility !== "private" || state.expiresAt !== null ? (
      <div className="expiry-row">
        <label htmlFor="expires-on">
          <strong>Make private after</strong>
          <span className="field-hint" style={{ display: "block" }}>
            {/* The single most important sentence in this dialog. "Expire"
                reads as "delete" to almost everybody, and this product does not
                delete documents at all. */}
            {state.visibility === "private"
              ? "It is private already, so this date does nothing useful. Clear it."
              : isFolder
                ? "Nothing is deleted. On this date the folder becomes private: its link stops working for good and it stops being public. The people you shared it with keep their access, and the date is cleared."
                : "Nothing is deleted. On this date it becomes private: its link stops working for good and open editing goes off. The people you shared it with by name keep it, and the date is cleared."}
          </span>
        </label>
        <div className="link-row">
          <input
            id="expires-on"
            type="date"
            value={toDateInput(state.expiresAt)}
            min={toDateInput(Date.now() + 24 * 60 * 60 * 1000)}
            disabled={busy}
            onChange={(e) => {
              const at = endOfDayMs(e.target.value);
              // An emptied field clears it; a half-typed one is not a date yet
              // and must not be sent as one. Typing the year, Chrome reports a
              // whole date at its first digit (0002-12-03), which the server
              // refuses as past and the field then loses: a date not yet in the
              // future is still being typed.
              if (e.target.value === "") void apply(state.visibility, state.publicEdit, null);
              else if (at !== null && at > Date.now()) void apply(state.visibility, state.publicEdit, at);
            }}
          />
          {state.expiresAt !== null ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void apply(state.visibility, state.publicEdit, null)}
            >
              Clear
            </button>
          ) : null}
        </div>
        {state.expiresAt !== null && (isFolder ? sharingLabel(state.expiresAt) : expiryLabel(state.expiresAt, Date.now(), state.visibility)) ? (
          <p className="field-hint">{isFolder ? sharingLabel(state.expiresAt) : expiryLabel(state.expiresAt, Date.now(), state.visibility)}</p>
        ) : null}
        {/* Private on its own is not private through a shared folder above it
            (ADR 0019), and a date that only makes it private leaves that. */}
        {!isFolder && state.expiresAt !== null && openFolders.length > 0 ? (
          <p className="field-hint" data-reach-warning="">
            Private still leaves it readable through {openFolders.map((r) => `“${r.path}”`).join(", ")}. Change that on the folder.
          </p>
        ) : null}
      </div>
      ) : null}
    </section>
  );
}
