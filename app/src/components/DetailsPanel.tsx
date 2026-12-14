// SPDX-License-Identifier: Apache-2.0
// A document's details: how long it is, when it was made and last updated, by whom and through what, and every version (SPEC §4, §17).

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Person } from "./Person";
import { Modal } from "./Modal";
import { expiryMs, formatDay, isExpired } from "../expiry";
import { formatTimestamp } from "../firestore";
import { commitUrl, githubAvailability } from "../github";
import { originOfVersion, viaOf } from "../provenance";
import { readingTime } from "../readingTime";
import { currentSummary } from "../workspace/tree";
import { detailsDesignLine } from "../templates";
import { ViaBadge } from "./ViaBadge";
import type { DocMeta, DocVersion, PublicDoc } from "../types";

/**
 * Opened from the version chip, which says the short form ("v7 · 6 min"),
 * and from the More menu, which calls it "Details and versions…" for a member.
 * A member sees the record: created, updated, any unsaved draft, and every
 * version with who published it and through what, each a link that opens it.
 * A reader without an account record sees what the public mirror says: how
 * long it is and when it was updated, never by whom (SPEC §17).
 *
 * This is the one list of versions: the More menu lists none of its own
 * (ADR 0057).
 */

const ORIGIN: Record<string, string> = { upload: "uploaded", edit: "published from the editor", fork: "made as a fork" };

function Who({ uid, email, via, channel }: { uid?: string | null; email: string | null | undefined; via: string | null; channel?: string | null }) {
  if (!email && !via) return null;
  return (
    <>
      {email ? (
        <>
          {" by "}
          <Person uid={uid} email={email} />
        </>
      ) : null}
      {via ? " " : ""}
      <ViaBadge via={via} channel={channel} title={`Published through ${via}, not by a person in the browser`} />
    </>
  );
}

/** The commit a version came from, short, and a link to it on GitHub where the repository and its address are known. */
function Commit({ sha, href }: { sha: string; href: string | null }) {
  const short = sha.slice(0, 7);
  return (
    <>
      {" · commit "}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          {short}
        </a>
      ) : (
        <code>{short}</code>
      )}
    </>
  );
}

export function DetailsPanel({
  title,
  docId,
  linkKey,
  meta,
  publicDoc,
  versions,
  viewing,
  words,
  slides,
  showDraft,
  uses,
  madeFrom,
  design,
  githubRepo,
  emailLower,
  onClose,
}: {
  /** The repository the document syncs with, when its root is known: a version's commit that went through its connection links there. */
  githubRepo?: string | null;
  /** Whose answer GitHub's address is asked as (it is kept per account). */
  emailLower?: string;
  /** A template's uses, for its owner alone: a number, never names (SPEC §26). */
  uses?: number;
  /** For its owner: the template it was made from, linked while they can still read it. */
  madeFrom?: { id: string; title: string; readable: boolean } | null;
  /** For its owner and editors: the design it wears, and why. */
  design?: { title: string; reason?: string; available?: boolean } | null;
  title: string;
  docId: string;
  linkKey?: string;
  /** The member's record; null for a reader who reads the mirror. */
  meta: DocMeta | null;
  publicDoc: PublicDoc | null;
  /** Every version a member can read, oldest first, as the viewer loads them. */
  versions: DocVersion[];
  /** The version on screen. */
  viewing: string;
  /** That version's word count, as the viewer's chip reads it; undefined until counted. */
  words: number | undefined;
  /** Slides the viewer found, when the document is a deck. */
  slides: number;
  /** An editor's: the unpublished draft is theirs to know about. */
  showDraft: boolean;
  onClose: () => void;
}) {
  const reading = readingTime(words);
  // A version names the connection its commit went through, never the repository: its commit is in the root's repository while
  // that is the connection the document syncs through now, or when it names none, made before versions kept it (ruling 5a-R9).
  const syncConn = meta?.sync?.conn ?? null;
  const linkable = (v: DocVersion) => Boolean(v.github?.commit) && (v.github?.conn === undefined || v.github.conn === syncConn);
  // GitHub's web address, asked for only where a commit is to be linked: a version that names one, in a repository we know.
  const linking = Boolean(githubRepo) && versions.some(linkable);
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
  // The card's answer: the current version's publish, which a rename does not move.
  const summary = meta ? currentSummary(meta) : null;
  const latest = summary?.latest ?? null;
  const updatedAt = summary ? summary.at : publicDoc?.updatedAt ?? null;
  const draft = showDraft ? meta?.draft : null;
  const keyed = linkKey ? `?k=${encodeURIComponent(linkKey)}` : "";
  // On a phone the toolbar has no room for the chip that says this.
  const expiresAt = expiryMs(meta?.expiresAt ?? publicDoc?.expiresAt ?? null);

  return (
    <Modal title={`Details of “${title}”`} onClose={onClose}>
      <dl className="details-list">
        <dt>Length</dt>
        <dd>
          {reading ?? "Not counted yet"}
          {typeof words === "number" ? ` · ${words.toLocaleString()} ${words === 1 ? "word" : "words"}` : ""}
          {slides > 1 ? ` · ${slides} slides` : ""}
        </dd>

        {meta ? (
          <>
            <dt>Created</dt>
            <dd>
              {formatTimestamp(meta.createdAt)} by <Person uid={meta.ownerUid} email={meta.ownerEmail} />
            </dd>
          </>
        ) : null}

        <dt>Updated</dt>
        <dd>
          {formatTimestamp(updatedAt)}
          {latest ? (
            <>
              {` (${latest.version})`}
              <Who email={latest.byEmail} via={viaOf(latest)} channel={latest.channel} />
            </>
          ) : null}
        </dd>

        {expiresAt !== null ? (
          <>
            <dt>{isExpired(expiresAt) ? "Date passed" : "Goes private"}</dt>
            <dd>{formatDay(expiresAt)}</dd>
          </>
        ) : null}

        {madeFrom ? (
          <>
            <dt>Made from</dt>
            <dd>
              {madeFrom.readable ? (
                <Link to={`/d/${madeFrom.id}`} onClick={onClose}>
                  {madeFrom.title}
                </Link>
              ) : (
                madeFrom.title
              )}
            </dd>
          </>
        ) : null}

        {design ? (
          <>
            <dt>Design</dt>
            <dd>{detailsDesignLine(design)}</dd>
          </>
        ) : null}

        {typeof uses === "number" ? (
          <>
            <dt>Used</dt>
            <dd>{uses === 1 ? "Used once" : `Used ${uses} times`}</dd>
          </>
        ) : null}

        {draft ? (
          <>
            <dt>Unpublished</dt>
            <dd>
              Changes saved {formatTimestamp(draft.updatedAt)} by <Person email={draft.updatedByEmail} />, not yet published
            </dd>
          </>
        ) : null}
      </dl>

      {versions.length > 0 ? (
        <>
          <h3 style={{ marginTop: "var(--s-4)" }}>Versions</h3>
          <ul className="activity-feed details-versions">
            {[...versions].reverse().map((v) => {
              const origin = originOfVersion(v);
              const how = origin ? ORIGIN[origin] : null;
              const length = readingTime(v.words);
              const current = v.versionId === meta?.currentVersion;
              return (
                <li key={v.versionId} className="activity-row">
                  <span>
                    {v.versionId === viewing ? (
                      <strong aria-current="page">{v.versionId}</strong>
                    ) : (
                      <Link to={`/d/${docId}/${v.versionId}${keyed}`} onClick={onClose}>
                        {v.versionId}
                      </Link>
                    )}
                    {current ? " · current" : ""}
                  </span>
                  <span className="details-how">
                    {how ?? "published"}
                    <Who uid={v.publishedBy?.uid} email={v.publishedByEmail} via={viaOf(v.publishedBy)} channel={v.publishedBy?.channel} />
                    {v.github?.commit ? <Commit sha={v.github.commit} href={githubRepo && web && linkable(v) ? commitUrl(web, githubRepo, v.github.commit) : null} /> : null}
                  </span>
                  {length ? <span className="caption">{length}</span> : null}
                  <span className="activity-when">{formatTimestamp(v.publishedAt)}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </Modal>
  );
}
