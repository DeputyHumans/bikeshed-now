// SPDX-License-Identifier: Apache-2.0
// The comments panel: threads, suggestions, replies, resolve, and who is typing (SPEC §6, §16, §17, §22).

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { addComment, listComments, setResolved } from "../firestore";
import { peerColor } from "../brand/tokens";
import { formatRelative } from "../firestore";
import { viaOf } from "../provenance";
import { ViaBadge } from "../components/ViaBadge";
import { logEvent } from "../analytics";
import { rejectSuggestion, reviseSuggestion, withdrawSuggestion } from "../suggestions";
import { SuggestForm } from "../components/SuggestPopover";
import type { Annotation, Comment, Suggestion } from "../types";
import type { Peer } from "../presence";
import { Person } from "../components/Person";
import { personName, usePeople, usePersonName } from "../people";

/**
 * A thread carries its author's colour, the same value that paints their
 * presence chip, their live caret, their rail marker and the edge of the
 * highlight in the document. Five surfaces, one colour, derived from the
 * address so it is stable between sessions.
 */

function CommentAuthor({ comment }: { comment: Comment }) {
  const via = viaOf(comment.actor);
  const name = usePersonName({ uid: comment.authorUid, email: comment.authorEmail });
  return (
    <div className="comment-head">
      <Person uid={comment.authorUid} email={comment.authorEmail} mark="dot" className="comment-author" />
      {/* Server-derived, so it can be stated as fact. The self-reported client
          and agent strings beside it get no badge, because a badge implying
          verification it does not have is worse than no badge. */}
      <ViaBadge via={via} channel={comment.actor?.channel} title={`Posted on ${name}'s behalf by ${via}`} />
      {comment.actor?.agent ? (
        <span className="self-reported" title="Self-reported by the client">
          {comment.actor.agent}
        </span>
      ) : null}
      <span>{formatRelative(comment.createdAt)}</span>
    </div>
  );
}

/** Whether a suggestion's claim is still held, and by whom. */
function claimHolder(s: Suggestion, now = Date.now()): { uid: string; email: string } | null {
  const until = s.claim?.until?.toMillis?.() ?? 0;
  return s.claim && until > now ? { uid: s.claim.uid, email: s.claim.email } : null;
}

/**
 * What a suggestion would change, as struck and inserted text — and as words,
 * for anybody not seeing the colours: "Replace … with …" (U9).
 */
function SuggestionChange({ exact, suggestion, stale }: { exact: string; suggestion: Suggestion; stale: boolean }) {
  const deleting = suggestion.replacement === "";
  const holder = suggestion.state === "pending" ? claimHolder(suggestion) : null;
  const decided = suggestion.state === "accepted" ? "Accepted" : suggestion.state === "rejected" ? "Rejected" : null;
  const decidedVia = decided ? viaOf(suggestion.decidedBy) : null;
  const decider = suggestion.decidedBy?.email ? { uid: suggestion.decidedBy.uid, email: suggestion.decidedBy.email } : null;
  usePeople([decider, holder].filter((p): p is { uid: string; email: string } => p !== null));
  const status =
    decided
      ? `${decided} by ${decider ? personName(decider) : "an approver"}`
      : suggestion.state === "withdrawn"
        ? `Withdrawn by ${decider ? personName(decider) : "its author"}`
        : stale
          ? "The text has changed since this was suggested, so it can’t be applied."
          : holder
            ? `${personName(holder)} is applying it…`
            : "Waiting for the owner or an approver.";
  return (
    <div className="suggestion" data-state={suggestion.state} data-stale={stale || undefined}>
      <p className="suggestion-change">
        <span className="visually-hidden">{deleting ? "Delete " : "Replace "}</span>
        <del>{exact}</del>
        {deleting ? (
          <span className="suggestion-delete" aria-hidden="true">
            {" "}
            (delete)
          </span>
        ) : (
          <>
            <span className="visually-hidden"> with </span>
            <span aria-hidden="true"> → </span>
            <ins>{suggestion.replacement}</ins>
          </>
        )}
      </p>
      <p className="suggestion-status">
        {status}
        {decidedVia ? " " : null}
        <ViaBadge via={decidedVia} channel={suggestion.decidedBy?.channel} title={`${decided} through ${decidedVia}, not by a person in the browser`} />
      </p>
      {suggestion.revisions?.length ? (
        // What its author proposed before, so a change of mind is on the
        // record rather than overwritten (SPEC §22).
        <details className="suggestion-history" onClick={(e) => e.stopPropagation()}>
          <summary>
            Changed {suggestion.revisions.length === 1 ? "once" : `${suggestion.revisions.length} times`}
          </summary>
          <ol>
            {suggestion.revisions.map((r, i) => (
              <li key={i}>
                {r.replacement === "" ? <em>(delete)</em> : <del>{r.replacement}</del>}
                <span className="suggestion-history-when"> · replaced {formatRelative(r.at)}</span>
                {r.note ? <p className="suggestion-history-note">{r.note}</p> : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

function Thread({
  docId,
  versionId,
  annotation,
  selected,
  canComment,
  readOnly = false,
  orphaned,
  stale,
  isApprover,
  linkKey,
  composingPeers,
  uid,
  emailLower,
  onSelect,
  onComposing,
  onReview,
  onCopyLink,
}: {
  docId: string;
  versionId: string;
  annotation: Annotation;
  selected: boolean;
  canComment: boolean;
  readOnly?: boolean;
  orphaned: boolean;
  stale: boolean;
  isApprover: boolean;
  linkKey?: string;
  composingPeers: Peer[];
  uid: string | null;
  emailLower: string;
  onSelect: () => void;
  onComposing: (threadId: string | null) => void;
  /** Open the review pass on this suggestion, where Accept lives. */
  onReview?: () => void;
  /** Copy the link to this thread (SPEC §6e). */
  onCopyLink?: () => void;
}) {
  const toast = useToast();
  const [comments, setComments] = useState<Comment[]>([]);
  const [reply, setReply] = useState("");
  usePeople(composingPeers.map((peer) => ({ uid: peer.uid, email: peer.email })));
  const [busy, setBusy] = useState(false);
  // Rejecting asks for a reason, which is optional; the field opens on demand.
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const suggestion = annotation.suggestion;
  const pending = suggestion?.state === "pending";
  const mine = Boolean(uid && annotation.authorUid === uid);
  const where = { docId, versionId, annId: annotation.annId, ...(linkKey ? { k: linkKey } : {}) };

  // Somebody else's live claim: the server refuses every change but theirs
  // until it lapses, so nothing is offered meanwhile. Rendered again the
  // moment it lapses, or the notice and the greyed-out buttons would stay.
  const claim = pending && suggestion?.claim && suggestion.claim.uid !== uid ? suggestion.claim : null;
  const until = claim?.until?.toMillis?.() ?? 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    const t = setTimeout(() => setNow(Date.now()), left + 50);
    return () => clearTimeout(t);
  }, [until]);
  usePeople(claim ? [{ uid: claim.uid, email: claim.email }] : []);
  const heldBy = claim && until > now ? personName({ uid: claim.uid, email: claim.email }) : null;
  const heldTitle = heldBy ? `${heldBy} is applying it right now.` : undefined;

  /** One suggestion action at a time, with its failure said rather than swallowed. */
  const act = async (run: () => Promise<unknown>) => {
    if (readOnly || busy) return;
    setBusy(true);
    try {
      await run();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const ref = useRef<HTMLLIElement>(null);

  useEffect(
    () => listComments(docId, versionId, annotation.annId, setComments),
    [docId, versionId, annotation.annId],
  );

  // A selected thread scrolls itself into view, because selection usually came
  // from clicking a highlight in the document rather than from this list.
  useEffect(() => {
    if (selected) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      ref.current?.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    }
  }, [selected]);

  const send = async () => {
    const body = reply.trim();
    // Enter reaches here without the button's `disabled`, so the guard is here:
    // a second Enter while the first is in flight would post the reply twice.
    if (readOnly || !canComment || !body || !uid || busy) return;
    setBusy(true);
    try {
      await addComment(docId, versionId, annotation.annId, body, uid, emailLower);
      logEvent({ name: "comment_create", params: {} });
      setReply("");
      onComposing(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copyLinkButton = onCopyLink ? (
    <button
      type="button"
      className="btn btn-sm btn-quiet thread-link"
      aria-label="Copy link to this comment"
      onClick={(e) => {
        e.stopPropagation();
        onCopyLink();
      }}
    >
      <Icon name="link" size={14} />
      Copy link
    </button>
  ) : null;

  return (
    <li
      ref={ref}
      className="thread"
      aria-selected={selected}
      data-resolved={annotation.resolved}
      style={{ ["--thread-color" as string]: peerColor(annotation.authorEmail) }}
      onClick={onSelect}
    >
      {!readOnly && suggestion && editing && pending ? (
        <SuggestForm
          exact={annotation.anchor.exact}
          initial={suggestion.replacement}
          submitLabel="Save"
          onSubmit={async (replacement, note) => {
            if (readOnly) return;
            try {
              await reviseSuggestion({ ...where, replacement, ...(note ? { note } : {}) });
              setEditing(false);
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
          onCancel={() => setEditing(false)}
        />
      ) : suggestion ? (
        <SuggestionChange exact={annotation.anchor.exact} suggestion={suggestion} stale={stale} />
      ) : annotation.anchor.exact ? (
        <p className="thread-quote">
          {orphaned ? <em>(no longer in the text) </em> : null}
          {annotation.anchor.exact}
        </p>
      ) : null}

      {comments
        // A server-written opener only restates the change shown above; a note
        // its author wrote, and every decision, stay.
        .filter((comment) => !(comment.opensSuggestion && comment.generated))
        .map((comment) => (
          <div key={comment.commentId} className="comment">
            <CommentAuthor comment={comment} />
            <p className="comment-body">{comment.body}</p>
          </div>
        ))}

      {!readOnly && pending && !editing && (isApprover || mine) ? (
        <div className="thread-actions suggestion-actions">
          {isApprover && rejecting ? (
            <>
              <input
                className="input"
                aria-label="Why reject it? (optional)"
                placeholder="Why? (optional)"
                value={reason}
                autoFocus
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void act(() => rejectSuggestion({ ...where, reason: reason.trim() }));
                  } else if (e.key === "Escape") {
                    setRejecting(false);
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  void act(() => rejectSuggestion({ ...where, reason: reason.trim() }));
                }}
              >
                Reject
              </button>
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                onClick={(e) => {
                  e.stopPropagation();
                  setRejecting(false);
                }}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {isApprover && onReview && !stale ? (
                // Accepting is an edit, so it happens in the editor, where the
                // change can be seen landing; this takes the approver there.
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    onReview();
                  }}
                >
                  Review
                </button>
              ) : null}
              {isApprover ? (
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  disabled={busy || Boolean(heldBy)}
                  title={heldTitle}
                  onClick={(e) => {
                    e.stopPropagation();
                    setRejecting(true);
                  }}
                >
                  Reject…
                </button>
              ) : null}
              {mine ? (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-quiet"
                    disabled={busy || Boolean(heldBy)}
                    title={heldTitle}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-quiet"
                    disabled={busy || Boolean(heldBy)}
                    title={heldTitle}
                    onClick={(e) => {
                      e.stopPropagation();
                      void act(() => withdrawSuggestion(where));
                    }}
                  >
                    Withdraw
                  </button>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {composingPeers.map((peer) => (
        <p
          key={peer.uid}
          className="thread-composing"
          style={{ ["--peer-color" as string]: peer.color }}
        >
          <span className="presence-dot" />
          {personName({ uid: peer.uid, email: peer.email, known: peer.name })} is replying…
        </p>
      ))}

      {!readOnly && canComment ? (
        <>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onFocus={() => onComposing(annotation.annId)}
            onBlur={() => onComposing(null)}
            onKeyDown={(e) => {
              // Enter sends; Shift-Enter is a newline. The overwhelmingly common
              // case is one line, and reaching for a button for it is friction.
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className="thread-actions">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={busy || !reply.trim()}
              aria-busy={busy}
              onClick={(e) => {
                e.stopPropagation();
                void send();
              }}
            >
              Reply
            </button>
            {/* A suggestion is settled by a decision, never by Resolve: the
                rules refuse it, and it would lift the publish gate unread. */}
            {suggestion ? null : (
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                onClick={(e) => {
                  e.stopPropagation();
                  if (uid) void setResolved(docId, versionId, annotation.annId, !annotation.resolved, uid, emailLower);
                }}
              >
                <Icon name="check" size={14} />
                {annotation.resolved ? "Reopen" : "Resolve"}
              </button>
            )}
            {copyLinkButton}
          </div>
        </>
      ) : onCopyLink ? (
        // Where this reader cannot reply — an archived version, a document they
        // only read — the link is still theirs to copy.
        <div className="thread-actions">
          {copyLinkButton}
        </div>
      ) : null}
    </li>
  );
}

export function Sidebar({
  docId,
  versionId,
  annotations,
  orphaned,
  stale = [],
  isApprover = false,
  linkKey,
  selectedId,
  canComment,
  readOnly = false,
  signedIn,
  peers,
  uid,
  emailLower,
  onSelect,
  onComposing,
  onSignIn,
  selectionKept = false,
  onClose,
  onReview,
  onCopyLink,
  reveal = null,
}: {
  docId: string;
  versionId: string;
  annotations: Annotation[];
  orphaned: string[];
  /** Pending suggestions whose exact text no longer stands (SPEC §22). */
  stale?: string[];
  isApprover?: boolean;
  linkKey?: string;
  selectedId: string | null;
  canComment: boolean;
  readOnly?: boolean;
  signedIn: boolean;
  peers: Peer[];
  uid: string | null;
  emailLower: string;
  onSelect: (annId: string | null) => void;
  onComposing: (threadId: string | null) => void;
  onSignIn: () => void;
  /** A passage is waiting on the sign-in, so the prompt can promise to keep it. */
  selectionKept?: boolean;
  onClose: () => void;
  /** Open the approver's review pass, on one suggestion or from the first. */
  onReview?: (annId?: string) => void;
  /** Copy the link to a thread (SPEC §6e). */
  onCopyLink?: (annId: string) => void;
  /** A resolved thread a link opened, shown though resolved threads are hidden (SPEC §6e). */
  reveal?: string | null;
}) {
  const [showResolved, setShowResolved] = useState(false);
  const orphanSet = useMemo(() => new Set(orphaned), [orphaned]);
  const staleSet = useMemo(() => new Set(stale), [stale]);

  // A resolved thread is hidden until asked for, except one a link opened: the
  // link must show the thread it names. Resolving a thread hides it as before.
  const visible = annotations.filter((a) => showResolved || !a.resolved || a.annId === reveal);
  const openCount = annotations.filter((a) => !a.resolved).length;
  const pendingCount = annotations.filter((a) => a.suggestion?.state === "pending").length;

  return (
    <aside className="comments-panel" aria-label="Comments">
      <div className="comments-head">
        <span className="comments-count">
          {openCount} open{annotations.length > openCount ? ` · ${annotations.length - openCount} resolved` : ""}
        </span>
        <button
          type="button"
          className="btn btn-quiet btn-sm"
          aria-pressed={showResolved}
          onClick={() => setShowResolved((v) => !v)}
        >
          {showResolved ? "Hide resolved" : "Show resolved"}
        </button>
        <button type="button" className="icon-btn comments-close" aria-label="Close comments" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      {/* Its own row, so the header keeps to one line: a count, a toggle and
          a close button that must never be squeezed to a sliver. */}
      {pendingCount > 0 ? (
        <div className="comments-review">
          <span>
            {pendingCount === 1 ? "1 suggested edit is" : `${pendingCount} suggested edits are`} waiting
          </span>
          {!readOnly && isApprover && onReview ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onReview()}>
              Review all
            </button>
          ) : null}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <p className="empty-state">
          {readOnly ? "No feedback to show on this archived version." : "Select any passage in the document to comment on it."}
        </p>
      ) : (
        <ul className="comments-list">
          {visible.map((annotation) => (
            <Thread
              key={annotation.annId}
              docId={docId}
              versionId={versionId}
              annotation={annotation}
              selected={selectedId === annotation.annId}
              readOnly={readOnly}
              canComment={canComment}
              orphaned={orphanSet.has(annotation.annId)}
              stale={staleSet.has(annotation.annId)}
              isApprover={isApprover}
              linkKey={linkKey}
              composingPeers={peers.filter((p) => p.composing === annotation.annId)}
              uid={uid}
              emailLower={emailLower}
              onSelect={() => onSelect(annotation.annId)}
              onComposing={onComposing}
              onReview={onReview ? () => onReview(annotation.annId) : undefined}
              onCopyLink={onCopyLink ? () => onCopyLink(annotation.annId) : undefined}
            />
          ))}
        </ul>
      )}

      {!readOnly && !signedIn ? (
        <div className="signin-to-comment">
          {/* The passage is kept across signing in, and the comment posts
              afterwards. A "sign in to comment" that loses what you highlighted
              is where the feature dies (SPEC §3, §17). */}
          <strong>Sign in to comment.</strong>
          {selectionKept ? " Your selection is kept." : null}
          <div style={{ marginTop: "var(--s-2)" }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onSignIn}>
              Sign in
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
