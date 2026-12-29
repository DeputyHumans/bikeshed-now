// SPDX-License-Identifier: Apache-2.0
// Reading statistics, and the Activity feed: everything that happened to a document, who did it and through what (SPEC §4, §17).

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "./Modal";
import { Icon, type IconName } from "./Icon";
import { Loading } from "./Spinner";
import { formatDuration, formatRelative, formatTimestamp, listDocViewers } from "../firestore";
import { describeActivity, droppedWords, fetchActivity, subjectOf, type ActivityItem } from "../activity";
import { Person } from "./Person";
import { formatDay } from "../expiry";
import { githubAvailability, pullUrl } from "../github";
import { viaOf } from "../provenance";
import { ViaBadge } from "./ViaBadge";
import type { Layer } from "../engagement/map";
import { EngagementPanel } from "./EngagementPanel";
import type { DocMeta, ViewerStat } from "../types";

/**
 * Two audiences, deliberately separated.
 *
 * The AGGREGATE rides on the document and every member sees it. The per-person
 * breakdown is editor-gated, because "who read this and for how long" is a
 * different kind of fact from "how many people read this", and open editing on
 * a public document must not hand it to a stranger.
 *
 * The feed is one list, newest first, from GET /activity: every change the log
 * records and every reading session, each saying who acted and through what.
 * It used to be reading sessions followed by access changes, two lists in one,
 * and never said who published a version or whether a person or an agent did.
 *
 * The owner, and only the owner, has a second view: how each part was read
 * (ADR 0062). Editors see exactly what they saw before it existed.
 */

type Filter = "all" | "people" | "automation";
type View = "activity" | "engagement";

const ICON: Record<string, IconName> = {
  read: "eye",
  "version.published": "upload",
  "version.withdrawn": "doc",
  "doc.renamed": "edit",
  "file.renamed": "edit",
  "draft.dropped": "trash",
  "doc.moved": "folder",
  "doc.placed": "folder",
  "doc.addressed": "link",
  "doc.visibility": "globe",
  "doc.expiry": "clock",
  "doc.expired": "clock",
  "doc.trust": "shield",
  "doc.trashed": "trash",
  "doc.restored": "trash",
  "access.changed": "share",
  "fork.created": "fork",
};

function ViewerRows({ viewers }: { viewers: ViewerStat[] }) {
  if (viewers.length === 0) return <p className="empty-state">Nobody has opened it yet.</p>;
  return (
    <ul className="activity-feed">
      {viewers.map((v) => (
        <li key={v.uid} className="activity-row">
          <Person uid={v.uid} email={v.email} mark="dot" />
          <span className="caption">
            {v.views} {v.views === 1 ? "visit" : "visits"} · {formatDuration(v.totalMs)}
          </span>
          <span className="activity-when">{formatRelative(v.lastViewedAt)}</span>
        </li>
      ))}
    </ul>
  );
}

function DroppedWords({ item, href }: { item: ActivityItem; href: string | null }) {
  const w = droppedWords(item);
  return (
    <span>
      {w.lead}
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          #{w.pr}
        </a>
      ) : (
        `#${w.pr}`
      )}
      {w.tail}
    </span>
  );
}

/** `href` is where "#n" goes: the pull request, in the root's repository, only for a connection the document syncs through now (SPEC §27). */
function ActivityRow({ item, docId, href }: { item: ActivityItem; docId: string; href: string | null }) {
  // The date's own change says so in its subject; an "agent" badge would be wrong.
  const via = item.channel === "system" ? null : viaOf(item);
  const ms = item.at ? Date.parse(item.at) : NaN;
  // A fork is sent as its day alone (SPEC §21), a UTC date, so it is shown as
  // that date rather than as the hour before midnight west of Greenwich.
  const day = item.at?.length === 10 && Number.isFinite(ms) ? formatDay(ms, "UTC") : null;
  return (
    <li className="activity-row">
      <Icon name={ICON[item.type] ?? "comment"} size={14} />
      {/* A person by their short name; a moved address is about addresses, and says them. */}
      <span>{item.by && subjectOf(item) === item.by && item.reason !== "address-moved" ? <Person email={item.by} /> : subjectOf(item)}</span>
      {item.type === "draft.dropped" ? <DroppedWords item={item} href={href} /> : <span>{describeActivity(item)}</span>}
      <ViaBadge via={via} channel={item.channel} title={`Done through ${via}, not by a person in the browser`} />
      {item.version ? (
        <span className="caption">
          <Link to={`/d/${docId}/${item.version}`}>{item.version}</Link>
          {item.type === "read" && !item.automated ? ` · ${formatDuration(item.ms)}` : ""}
        </span>
      ) : null}
      {Number.isFinite(ms) ? (
        <time
          className="activity-when"
          dateTime={item.at ?? undefined}
          title={day ?? formatTimestamp(ms)}
        >
          {day ?? formatRelative(ms)}
        </time>
      ) : null}
    </li>
  );
}

export function StatsPanel({
  meta,
  canSeeDetail,
  isOwner = false,
  githubRepo,
  emailLower,
  shownVersion,
  onShowMap,
  onClose,
}: {
  meta: DocMeta;
  /** Owner or a real editor. Open editing does not qualify. */
  canSeeDetail: boolean;
  /** The owner alone sees how each part was read; the server answers nobody else. */
  isOwner?: boolean;
  /** The root's repository, when the viewer knows it (as Details gets it); a dropped draft links its pull request only then. */
  githubRepo?: string | null;
  emailLower?: string | null;
  /** The version on screen, and how to draw the reading map over it (SPEC §17). */
  shownVersion?: string | null;
  onShowMap?: (pick: { version: string; layer: Layer }) => void;
  onClose: () => void;
}) {
  const [viewers, setViewers] = useState<ViewerStat[]>([]);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("activity");
  // Until both are in, "Nobody has opened it yet" would be a guess.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!canSeeDetail) return;
    let live = true;
    void Promise.all([
      listDocViewers(meta.docId).then((v) => live && setViewers(v)).catch(() => live && setViewers([])),
      fetchActivity(meta.docId)
        .then((page) => {
          if (!live) return;
          setItems(page.items);
          setNext(page.next);
        })
        .catch((e: Error) => live && setFailed(e.message)),
    ]).then(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [meta.docId, canSeeDetail]);

  const loadMore = () => {
    if (!next || more) return;
    setMore(true);
    fetchActivity(meta.docId, next)
      .then((page) => {
        setItems((have) => [...have, ...page.items]);
        setNext(page.next);
      })
      .catch((e: Error) => setFailed(e.message))
      .finally(() => setMore(false));
  };

  // A pull request is linked only in the repository this document syncs through now: its connection is the item's, and the person's
  // list holds the root (so the repository is known). GitHub's address is asked for only where such a row is on show; an unsynced
  // document asks for nothing. Otherwise "#n" is text, and the repository's name appears nowhere in the page.
  const syncConn = meta.sync?.conn ?? null;
  const linkable = (i: ActivityItem) => i.type === "draft.dropped" && typeof i.pr === "number" && i.conn !== undefined && i.conn === syncConn;
  const linking = Boolean(githubRepo) && items.some(linkable);
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => {
    if (!linking) return;
    let live = true;
    void githubAvailability(emailLower ?? "").then((answer) => {
      if (live) setWeb(answer.web);
    });
    return () => {
      live = false;
    };
  }, [linking, emailLower]);
  const pullHref = (i: ActivityItem) => (web && githubRepo && linkable(i) ? pullUrl(web, githubRepo, i.pr as number) : null);

  const stats = meta.stats;
  const identified = viewers.length;
  // Every row, not only reads: an agent's grant is automation, a person's
  // publish is not.
  const shown = items.filter((i) =>
    filter === "all" ? true : filter === "automation" ? i.automated === true : i.automated !== true,
  );

  return (
    <Modal title={view === "engagement" ? `How “${meta.title}” was read` : `Activity on “${meta.title}”`} onClose={onClose} wide>
      {isOwner ? (
        <div className="pane-toggle" style={{ display: "inline-flex", marginBottom: "var(--s-3)" }}>
          {(["activity", "engagement"] as View[]).map((value) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
              {value === "activity" ? "Activity" : "Engagement"}
            </button>
          ))}
        </div>
      ) : null}
      {view === "engagement" ? (
        <EngagementPanel docId={meta.docId} onGo={onClose} shownVersion={shownVersion} onShowMap={onShowMap} />
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-tile">
              <div className="stat-value">{stats?.views ?? 0}</div>
              {/* Sessions are counted; people are not. An anonymous reader has no
                  identity to roll up, and no IP or fingerprint is collected to
                  invent one. Saying both numbers is more honest than saying one. */}
              {/* Embedded visits are a part of the visits, not more of them: the
                  embed page runs the same clock (SPEC §4). An aggregate, so any
                  member sees it, as they see the visits. */}
              <div className="stat-label">
                visits{canSeeDetail && identified ? ` · ${identified} identified` : ""}
                {stats?.embeds ? ` · ${stats.embeds} in embeds` : ""}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{formatDuration(stats?.totalMs)}</div>
              <div className="stat-label">time spent reading</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{stats?.commits ?? 0}</div>
              <div className="stat-label">versions published</div>
            </div>
            {stats?.apiReads ? (
              <div className="stat-tile">
                <div className="stat-value">{stats.apiReads}</div>
                {/* Counted separately and never folded into the human numbers: an
                    agent fetching a document forty times would otherwise make both
                    meaningless, and reading TIME has no meaning for a machine. */}
                <div className="stat-label">automated reads</div>
              </div>
            ) : null}
          </div>

          {!canSeeDetail ? (
            <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
              Only the owner and its editors can see who read this document.
            </p>
          ) : !loaded ? (
            <Loading label="Loading the activity" />
          ) : (
            <>
              <h3 style={{ marginTop: "var(--s-4)" }}>Readers</h3>
              <ViewerRows viewers={viewers} />

              <h3 style={{ marginTop: "var(--s-4)" }}>Recent activity</h3>
              <div className="pane-toggle" style={{ display: "inline-flex", marginBottom: "var(--s-2)" }}>
                {(["all", "people", "automation"] as Filter[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                  >
                    {value === "all" ? "Everything" : value === "people" ? "People" : "Automation"}
                  </button>
                ))}
              </div>
              {failed ? <p className="field-error">{failed}</p> : null}
              <ul className="activity-feed">
                {shown.map((item) => (
                  <ActivityRow key={item.id} item={item} docId={meta.docId} href={pullHref(item)} />
                ))}
                {shown.length === 0 && !failed ? <li className="empty-state">Nothing yet.</li> : null}
              </ul>
              {next ? (
                <button type="button" className="btn btn-sm" disabled={more} aria-busy={more} onClick={loadMore}>
                  Show earlier activity
                </button>
              ) : null}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
