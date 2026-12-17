// SPDX-License-Identifier: Apache-2.0
// The manage view of a GitHub connection: where each folder syncs, its state in words, what needs attention, and the changes its owner may make (SPEC §27).

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import {
  applyDeletes,
  connectionStatus,
  disconnect,
  GITHUB_WEB,
  goToGitHub,
  onGitHubUrl,
  pauseMapping,
  pullUrl,
  putBack,
  removeMapping,
  resumeMapping,
  startConnect,
  syncNow,
  syncRootOf,
  type ConnectionStatus,
  type MappingLine,
} from "../github";
import { ApiError } from "../api";
import type { FolderMeta } from "../types";
import { andMore, arrivingWords, attentionFact, attentionPull, disconnectedWords, DISCONNECTING_HINT, isArriving, mappingParts, pageFact, pageFix, pathWords, pausedWords, pauseWhy, pullButton, removedLine, sendingWords, stateWords, type Shown } from "../workspace/sync";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ErrorBanner, liveState, messageOf, SyncLine } from "./GitHubParts";

/** What the manage view needs of the dialog's props. */
export interface ManageProps {
  folder: FolderMeta;
  folders: readonly FolderMeta[];
  web?: string;
  onClose: () => void;
}

// --- Managing --------------------------------------------------------------------

type Asking = { kind: "remove"; line: MappingLine } | { kind: "disconnect" };

/** A consequential change, asked inline: what it does, and that it deletes nothing. */
function Ask({ title, children, yes, busy, onYes, onNo }: { title: string; children: ReactNode; yes: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const id = useId();
  return (
    <div className="banner banner-warn" role="group" aria-labelledby={id}>
      <div>
        <p>
          <strong id={id}>{title}</strong>
        </p>
        <p>{children}</p>
        <div className="member-actions">
          <button type="button" className="btn btn-danger btn-sm" disabled={busy} aria-busy={busy} onClick={onYes}>
            {yes}
          </button>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={onNo}>
            Keep syncing
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * What needs attention on a mapping, as the server listed it: each document's
 * repository path, then the fact its reason states, naming the file or folder
 * its entry names (`attentionFact`), then how many more there are than the
 * list holds. The count is the mapping's own, exact; the list is its first
 * few (SPEC §27). The colon after the path is text, so a screen reader hears
 * the two apart. A conflict whose pull request has a number links to it
 * beneath its fact, as the banner does, by `pull`.
 */
function Attention({ line, folders, link, pull }: { line: MappingLine; folders: readonly FolderMeta[]; link: (path: string) => string; pull: (n: number) => string }) {
  const items = line.attention ?? [];
  if (items.length === 0) return null;
  const more = (line.attentionCount ?? items.length) - items.length;
  return (
    <ul className="sync-attention share-sub">
      {items.map((a, i) =>
        a.docId === undefined ? (
          // A page on GitHub that didn't come in has no document: its path is the file or folder there, and its fix is said beneath.
          <li key={`page:${a.path ?? i}:${a.reason}`}>
            {a.path ? (
              <span className="sync-attention-path">
                <a href={link(a.path)} target="_blank" rel="noopener noreferrer">
                  {a.path}
                </a>
                {": "}
              </span>
            ) : null}
            {pageFact(a, (id) => folders.find((f) => f.folderId === id)?.name)}
            {pageFix(a) ? <span className="sync-attention-fix">{pageFix(a)}</span> : null}
          </li>
        ) : (
          <li key={a.docId}>
            {a.path ? <span className="sync-attention-path">{`${a.path}: `}</span> : null}
            {attentionFact(a)}
            <PullLink n={attentionPull(a)} href={pull} />
          </li>
        ),
      )}
      {more > 0 ? <li>{andMore(more)}</li> : null}
    </ul>
  );
}

/**
 * What GitHub removed that the breaker stopped, under the words that say how many: each path as GitHub had it, the first 50, then
 * how many more. Paths, not titles: a listing's title may be a document the manager can't open, and GitHub's paths are shown here
 * already. A line from a server that sent none says the count alone.
 */
function Removed({ count, items }: { count: number; items: readonly string[] }) {
  if (items.length === 0) return null;
  const more = count - items.length;
  return (
    <ul className="sync-attention sync-removed share-sub">
      {items.map((path, i) => (
        <li key={`${i}:${path}`}>
          <span className="sync-attention-path">{path}</span>
        </li>
      ))}
      {more > 0 ? <li>{andMore(more)}</li> : null}
    </ul>
  );
}

/** A conflict's pull request, on a line of its own beneath the fact; nothing before it has a number. */
function PullLink({ n, href }: { n: number | null; href: (n: number) => string }) {
  if (n === null) return null;
  return (
    <span className="sync-attention-fix">
      <a href={href(n)} target="_blank" rel="noopener noreferrer">
        {pullButton(n)}
      </a>
    </span>
  );
}

export function ManageConnection({ folder, folders, web = GITHUB_WEB, onClose }: ManageProps) {
  // The connection this dialog manages, as the root it opened on names it.
  const [conn] = useState(() => syncRootOf(folder)?.conn ?? null);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inFlight = useRef(false);
  // Read again after each change: the answer is the server's, and the reconciler's to move.
  const [reads, setReads] = useState(0);
  const ids = useId();

  useEffect(() => {
    let live = true;
    connectionStatus(folder.folderId).then(
      (s) => {
        if (live) setStatus(s);
      },
      (e: unknown) => {
        if (live) setError(messageOf(e));
      },
    );
    return () => {
      live = false;
    };
  }, [folder.folderId, reads]);

  const perform = async (what: string, run: () => Promise<unknown>, leaving = false, name = folder.name) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(what);
    setError(null);
    try {
      await run();
      if (leaving) return;
      setAsking(null);
      setReads((n) => n + 1);
    } catch (e) {
      // A pause the system made comes with its code, which the app says in its own words; a code it doesn't know keeps the server's sentence.
      const repo = status?.repoFullName ?? "the repository";
      setError(
        e instanceof ApiError && e.status === 409 && e.reason && pauseWhy(e.reason, repo, name, true, status?.branch) !== null
          ? pausedWords(e.reason, repo, name, true, status?.branch)
          : messageOf(e),
      );
    }
    inFlight.current = false;
    setBusy(null);
  };

  const addFolder = () =>
    void perform(
      "add",
      async () => {
        const { url } = await startConnect({ folderId: folder.folderId });
        goToGitHub(url);
      },
      true,
    );

  /**
   * Each root's live state over the server's answer, which the reconciler
   * moves on from. A mapping's root carries its marker for as long as the
   * mapping lasts, and a removal ends with both gone, so a folder whose live
   * marker no longer names this connection is disconnected, whatever the
   * server last said: removed from another tab or by another manager, or
   * connected again elsewhere, there is nothing left to do here. A folder the
   * person's list doesn't hold has only the server's answer to go on.
   */
  const now = (line: MappingLine): { state: Shown; reason?: string } => {
    const live = line.folderId === folder.folderId ? folder : folders.find((f) => f.folderId === line.folderId);
    if (live && syncRootOf(live)?.conn !== conn) return { state: "disconnected" };
    return liveState(live) ?? line;
  };

  const lines = status?.owner ? (status.mappings ?? []) : [];
  const states = lines.map((line) => now(line).state);
  // Nothing here syncs any more: the window says so and nothing else, whatever a read of what is gone answered.
  const over = status !== null && lines.length > 0 && states.every((s) => s === "disconnected");
  const ending = !over && lines.length > 0 && states.every((s) => s === "disconnected" || s === "removing");

  const done = (
    <button type="button" className="btn btn-primary" onClick={onClose}>
      Done
    </button>
  );

  let body: ReactNode;
  if (!status) {
    body = error ? null : <p role="status">Reading where it syncs…</p>;
  } else if (over) {
    const { title, line } = disconnectedWords(lines.map((l) => l.name), status.repoFullName);
    body = (
      <div role="status">
        <h3>{title}</h3>
        <p>{line}</p>
      </div>
    );
  } else if (!status.owner) {
    // Someone who can read it but not manage it: where it syncs, and nothing
    // to change. The folder's owner always manages it, whoever connected it,
    // so this is a list gone stale. Its state is the root's live one, as on
    // the rows of those who manage it.
    const shown = liveState(folder) ?? status;
    body = (
      <>
        <h3>{`${status.repoFullName} · ${status.branch}`}</h3>
        <p>{`${folder.name} syncs with ${pathWords(status.path)} on ${status.branch} of ${status.repoFullName}.`}</p>
        <p className="share-sub">{stateWords(shown.state, shown.reason, status.repoFullName, folder.name, false, status.branch)}</p>
        <p className="field-hint">Only the folder's owner, or the person who connected it, can change how it syncs.</p>
      </>
    );
  } else {
    const repo = status.repoFullName;
    body = (
      <>
        <h3>{`${repo} · ${status.branch}`}</h3>
        <ul className="member-list">
          {lines.map((line, i) => {
            const { state, reason } = now(line);
            const described = `${ids}-line-${i}`;
            // Out of the connection, beside folders still in it: its name and that it is over, with no pair, link or button left to act on.
            if (state === "disconnected") {
              return (
                <li key={line.folderId} className="member-row">
                  <Icon name="folder" size={16} />
                  <span className="share-principal">
                    <span className="share-name">{line.name}</span>
                    <span className="share-sub">{stateWords(state, reason, repo, line.name, true, status.branch)}</span>
                  </span>
                </li>
              );
            }
            const one = busy !== null;
            // A pause of the person's own is Resume's; one the system made, Sync now's, once its cause is put right.
            const mine = state === "paused" && reason === "by-owner";
            // The breaker's answers, while GitHub's removals wait on them; Put them back on GitHub also answers a folder gone from GitHub,
            // the mapping's own pause, which the connection's says nothing of while it is paused too (`gone`).
            const removed = state === "paused" ? line.deletes : undefined;
            const gone = state === "paused" && (reason === "path-gone" || line.gone === true);
            // Sync now would act on this pause alone, which only its two answers end: they stand in its place.
            const answersOnly = state === "paused" && reason === "deletes";
            // A row with the breaker's answers puts its words across the row and its buttons beneath them: beside four buttons, the
            // words' column is too narrow at a laptop's width, and a path in it breaks mid-word. What GitHub removed is listed across
            // the row too, under the answers on screen but before them in the document, so a screen reader hears how many, the paths,
            // then the two answers (dialogs.css .member-row-full).
            const listed = removed !== undefined && (removed.items ?? []).length > 0;
            return (
              <li key={line.folderId} className={removed !== undefined ? "member-row member-row-full" : "member-row"}>
                <Icon name="sync" size={16} />
                <span className="share-principal">
                  <SyncLine parts={mappingParts(repo, status.branch, line.path, line.name)} id={described} />
                  <span className="share-sub">{stateWords(state, reason, repo, line.name, true, status.branch)}</span>
                  {removed ? <span className="share-sub">{removedLine(removed.count, line.path, removed.head, removed.earlier)}</span> : null}
                  {/* Still to come in, while the mapping is syncing: its count stays stored through a pause, and the line is back with it (4b-R43). */}
                  {isArriving(state) && (line.arriving ?? 0) > 0 ? <span className="share-sub">{arrivingWords(line.arriving as number)}</span> : null}
                  {/* Still to go to GitHub, the same way: a first pass of hundreds of pictures takes minutes, and Connecting alone said nothing of it. */}
                  {isArriving(state) && (line.sending ?? 0) > 0 ? <span className="share-sub">{sendingWords(line.sending as number)}</span> : null}
                  {/* A folder gone from GitHub has nothing there to link to: its path is said, and Put them back on GitHub answers it. */}
                  <span className="share-sub">
                    {"On GitHub: "}
                    {gone ? (
                      pathWords(line.path)
                    ) : (
                      <a href={onGitHubUrl(web, repo, status.branch, line.path)} target="_blank" rel="noopener noreferrer">
                        {pathWords(line.path)}
                      </a>
                    )}
                  </span>
                  <Attention line={line} folders={folders} link={(path) => onGitHubUrl(web, repo, status.branch, path)} pull={(n) => pullUrl(web, repo, n)} />
                </span>
                {listed ? <Removed count={removed.count} items={removed.items ?? []} /> : null}
                {/* Two answers and Remove… are wider than a phone: they wrap (dialogs.css). */}
                <span className="member-actions member-actions-wrap">
                  {mine ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("resume", () => resumeMapping(line.folderId), false, line.name)}>
                      Resume
                    </button>
                  ) : state === "marking" || state === "connected" ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("pause", () => pauseMapping(line.folderId), false, line.name)}>
                      Pause
                    </button>
                  ) : null}
                  {removed ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("applyDeletes", () => applyDeletes(line.folderId), false, line.name)}>
                      Put them in the Trash
                    </button>
                  ) : null}
                  {removed || gone ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("putBack", () => putBack(line.folderId), false, line.name)}>
                      Put them back on GitHub
                    </button>
                  ) : null}
                  {/* At Connecting too: a pass that stalled is started again by it, where Pause then Resume was the only way. */}
                  {state === "marking" || state === "connected" || (state === "paused" && !mine && !answersOnly) ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("sync", () => syncNow(line.folderId), false, line.name)}>
                      Sync now
                    </button>
                  ) : null}
                  {state !== "removing" ? (
                    <button type="button" className="btn btn-quiet btn-sm" aria-describedby={described} disabled={one} onClick={() => setAsking({ kind: "remove", line })}>
                      Remove…
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
        {asking?.kind === "remove" ? (
          <Ask
            title={`Stop syncing ${asking.line.name}?`}
            yes="Remove"
            busy={busy === "remove"}
            onYes={() => void perform("remove", () => removeMapping(asking.line.folderId), false, asking.line.name)}
            onNo={() => setAsking(null)}
          >
            {`Nothing is deleted on either side: ${asking.line.name} keeps its documents here, and ${pathWords(asking.line.path)} keeps its files on GitHub. They stop changing each other.`}
          </Ask>
        ) : null}
        <p className="field-hint">Comments, suggestions and sharing stay in Bikeshed.</p>
        <div className="danger-zone">
          {asking?.kind === "disconnect" ? (
            <Ask
              title={`Disconnect from ${repo}?`}
              yes="Disconnect"
              busy={busy === "disconnect"}
              onYes={() => void perform("disconnect", () => disconnect(folder.folderId))}
              onNo={() => setAsking(null)}
            >
              {`${lines.length === 1 ? "Your folder stops" : `Your ${lines.length} folders stop`} syncing with ${repo} on ${status.branch}. Nothing is deleted on either side: each folder keeps its documents here, and the repository keeps its files on GitHub.`}
            </Ask>
          ) : ending ? (
            <>
              <button type="button" className="btn btn-danger btn-sm" disabled aria-busy>
                Disconnecting…
              </button>
              <p className="field-hint" role="status">
                {DISCONNECTING_HINT}
              </p>
            </>
          ) : (
            <button type="button" className="btn btn-danger btn-sm" disabled={busy !== null} onClick={() => setAsking({ kind: "disconnect" })}>
              Disconnect…
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <Modal
      title={`“${folder.name}” on GitHub`}
      wide
      className="github-window"
      onClose={onClose}
      footer={
        status?.owner && !over ? (
          <>
            <button type="button" className="btn" disabled={busy !== null || ending} aria-busy={busy === "add"} onClick={addFolder}>
              Add a folder
            </button>
            <span className="spacer" />
            {done}
          </>
        ) : (
          done
        )
      }
    >
      {error && !over ? <ErrorBanner>{error}</ErrorBanner> : null}
      {body}
    </Modal>
  );
}
