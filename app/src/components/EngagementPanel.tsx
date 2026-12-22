// SPDX-License-Identifier: Apache-2.0
// How each part of a version was read, for its owner: sections, drop-off, what readers clicked, and every session (SPEC §4 "Engagement", ADR 0062).

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "./Spinner";
import { Person } from "./Person";
import { formatRelative, formatTimestamp } from "../firestore";
import {
  coverageLine,
  devicesLine,
  fetchEngagement,
  PACE_WORDS,
  percent,
  reachedAtLeast,
  readingTime,
  sectionsNoun,
  sessionLine,
  type EngagementReport,
  type SectionReport,
  type SessionRow,
} from "../engagement/report";

/**
 * Everything here is drawn from GET /engagement, which answers the owner alone.
 * The sections table is the chart's own table view: every bar's number is
 * printed beside it, so nothing is read off a colour or a hover. One hue does
 * all the drawing, the accent, because the only thing any mark says is "how
 * much"; rage and dead clicks are counts in ink, not alarms.
 */

const TOP_TARGETS = 10;
const TOP_LINKS = 10;

function HeatGrid({ heat, label, restedMost }: { heat: number[]; label: string; restedMost: string | null }) {
  const max = Math.max(...heat);
  const where = restedMost ? `the ${restedMost}` : null;
  return (
    <span className="engagement-heat" role="img" aria-label={where ? `${label}: the mouse rested most in ${where}` : `${label}: no mouse`} title={where ? `The mouse rested most in ${where}` : undefined}>
      {heat.map((ms, i) => (
        // Steps of one hue, light to dark; an empty cell is the surface.
        <span key={i} className="engagement-heat-cell" style={ms > 0 ? { opacity: 0.15 + 0.85 * (ms / max) } : { background: "var(--color-surface)" }} />
      ))}
    </span>
  );
}

function SectionLink({ s, docId, version, current, onGo }: { s: SectionReport; docId: string; version: string; current: string | null; onGo: () => void }) {
  const label = s.label || `${s.index + 1}`;
  if (!s.place) return <span>{label}</span>;
  const pathname = version === current ? `/d/${docId}` : `/d/${docId}/${version}`;
  return (
    <Link to={{ pathname, hash: s.place }} onClick={onGo} title="Go to it in the document">
      {label}
    </Link>
  );
}

function SectionsTable({ r, onGo }: { r: EngagementReport; onGo: () => void }) {
  const noun = sectionsNoun(r.layout);
  const most = Math.max(1, ...r.sections.map((s) => s.ms));
  const heat = r.sections.some((s) => s.heat);
  return (
    <div className="engagement-scroll">
      <table className="engagement-table">
        <thead>
          <tr>
            <th scope="col">{noun}</th>
            <th scope="col">Share of time</th>
            <th scope="col" className="num">Per reader</th>
            <th scope="col">Pace</th>
            <th scope="col" className="num">Reached</th>
            <th scope="col" className="num">Selected</th>
            <th scope="col" className="num">Clicks</th>
            <th scope="col" className="num" title="Rage clicks, then clicks on something that does nothing">Rage · dead</th>
            {heat ? <th scope="col">Mouse</th> : null}
          </tr>
        </thead>
        <tbody>
          {r.sections.map((s) => (
            <tr key={s.index}>
              <th scope="row" className="engagement-section">
                <SectionLink s={s} docId={r.docId} version={r.version} current={r.current} onGo={onGo} />
              </th>
              <td>
                <span className="engagement-meter">
                  <span className="engagement-track" aria-hidden="true">
                    <span className="engagement-bar" style={{ width: `${(s.ms / most) * 100}%` }} />
                  </span>
                  <span className="engagement-figure">{percent(s.ms, r.ms)}</span>
                </span>
              </td>
              <td className="num">{s.reached ? readingTime(s.msPerReader) : "—"}</td>
              <td title={s.readRatio !== null ? `${Math.round(s.readRatio * 100)}% of the time its ${s.words} words take` : `${s.words} words: too few to judge`}>
                {s.pace ? PACE_WORDS[s.pace] : "—"}
              </td>
              <td className="num">{percent(s.reached, r.sessions)}</td>
              <td className="num">{s.selections || ""}</td>
              <td className="num">{s.clicks || ""}</td>
              <td className="num">{s.rage || s.dead ? `${s.rage} · ${s.dead}` : ""}</td>
              {heat ? <td>{s.heat ? <HeatGrid heat={s.heat} label={s.label} restedMost={s.restedMost} /> : null}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {heat ? (
        <p className="caption engagement-key">
          <span className="engagement-key-ramp" aria-hidden="true" /> Where the mouse rested in each part, less to more.
        </p>
      ) : null}
    </div>
  );
}

function DropOff({ r }: { r: EngagementReport }) {
  const tenths = Array.from({ length: 10 }, (_, i) => i + 1).map((t) => ({ t, share: reachedAtLeast(r.depth, t) }));
  return (
    <figure className="engagement-dropoff">
      <div className="engagement-columns" aria-hidden="true">
        {tenths.map(({ t, share }) => (
          <span key={t} className="engagement-column-slot" title={`${Math.round(share * 100)}% got ${t * 10}% of the way down`}>
            <span className="engagement-column" style={{ height: `${Math.max(share * 100, share > 0 ? 2 : 0)}%` }} />
          </span>
        ))}
      </div>
      <div className="engagement-axis caption" aria-hidden="true">
        <span>{Math.round(tenths[0].share * 100)}% past the first tenth</span>
        <span>{Math.round(tenths[9].share * 100)}% to the end</span>
      </div>
      <table className="visually-hidden">
        <caption>How far down readers got</caption>
        <thead>
          <tr>
            <th scope="col">At least</th>
            <th scope="col">Sessions</th>
          </tr>
        </thead>
        <tbody>
          {tenths.map(({ t, share }) => (
            <tr key={t}>
              <td>{t * 10}% of the way down</td>
              <td>{Math.round(share * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Clicked({ r, onGo }: { r: EngagementReport; onGo: () => void }) {
  const shown = r.targets.slice(0, TOP_TARGETS);
  if (shown.length === 0) return <p className="empty-state">{r.coverage.pointer ? "Nothing was clicked." : "No clicks could be measured."}</p>;
  return (
    <ul className="activity-feed">
      {shown.map((t) => (
        <li key={`${t.section}:${t.d}`} className="activity-row">
          <code className="engagement-target">{t.d || "the page"}</code>
          <span className="caption">
            in <SectionLink s={r.sections[t.section]} docId={r.docId} version={r.version} current={r.current} onGo={onGo} />
          </span>
          <span className="activity-when">
            {[`${t.clicks} ${t.clicks === 1 ? "click" : "clicks"}`, t.rage ? `${t.rage} rage` : "", t.dead ? `${t.dead} dead` : ""].filter(Boolean).join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Sessions({ r, items, next, more, onMore }: { r: EngagementReport; items: SessionRow[]; next: string | null; more: boolean; onMore: () => void }) {
  const noun = sectionsNoun(r.layout);
  if (items.length === 0) return <p className="empty-state">No session is listed. Readers who turned analytics off are counted above and never listed here.</p>;
  return (
    <>
      <ul className="activity-feed">
        {items.map((s) => {
          const most = Math.max(1, ...s.sections);
          const at = s.startedAt ? Date.parse(s.startedAt) : NaN;
          return (
            <li key={s.id} className="activity-row engagement-session-row">
              <details>
                <summary>
                  <span className="engagement-reader">
                    {s.reader ? <Person email={s.reader} mark="dot" /> : s.signedIn ? "A former account" : "Anonymous reader"}
                  </span>
                  <span className="caption">{sessionLine(s, r.sections, noun)}</span>
                  {Number.isFinite(at) ? (
                    <time className="activity-when" dateTime={s.startedAt ?? undefined} title={formatTimestamp(at)}>
                      {formatRelative(at)}
                    </time>
                  ) : null}
                </summary>
                <table className="engagement-table engagement-session-table">
                  <tbody>
                    {r.sections.map((sec, i) => (
                      <tr key={i}>
                        <th scope="row">{sec.label || `${i + 1}`}</th>
                        <td>
                          <span className="engagement-meter">
                            <span className="engagement-track" aria-hidden="true">
                              <span className="engagement-bar" style={{ width: `${((s.sections[i] ?? 0) / most) * 100}%` }} />
                            </span>
                            <span className="engagement-figure">{s.sections[i] ? readingTime(s.sections[i]) : "—"}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!s.observed.pointer ? <p className="caption">Clicks couldn't be measured in this session.</p> : null}
              </details>
            </li>
          );
        })}
      </ul>
      {next ? (
        <button type="button" className="btn btn-sm" disabled={more} aria-busy={more} onClick={onMore}>
          Show earlier sessions
        </button>
      ) : null}
    </>
  );
}

export function EngagementPanel({ docId, onGo }: { docId: string; onGo: () => void }) {
  const [version, setVersion] = useState<string | null>(null);
  const [report, setReport] = useState<EngagementReport | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [items, setItems] = useState<SessionRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(null);
    fetchEngagement(docId, { version, sessions: true })
      .then((r) => {
        if (!live) return;
        setReport(r);
        setItems(r.sessionList?.items ?? []);
        setNext(r.sessionList?.next ?? null);
      })
      .catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
  }, [docId, version]);

  const loadMore = () => {
    if (!next || more || !report) return;
    setMore(true);
    fetchEngagement(docId, { version: report.version, sessions: true, before: next })
      .then((r) => {
        setItems((have) => [...have, ...(r.sessionList?.items ?? [])]);
        setNext(r.sessionList?.next ?? null);
      })
      .catch((e: Error) => setFailed(e.message))
      .finally(() => setMore(false));
  };

  if (failed && !report) return <p className="field-error">{failed}</p>;
  if (!report) return <Loading label="Loading how it was read" />;

  const r = report;
  const choices = r.versions.includes(r.version) ? r.versions : [r.version, ...r.versions];
  const rage = r.sections.reduce((n, s) => n + s.rage, 0);
  const dead = r.sections.reduce((n, s) => n + s.dead, 0);
  const coverage = coverageLine(r.coverage);
  const actions = [
    r.prints ? `printed ${r.prints} ${r.prints === 1 ? "time" : "times"}` : "",
    r.downloads ? `downloaded ${r.downloads} ${r.downloads === 1 ? "time" : "times"}` : "",
    r.interruptions ? `readers left and came back ${r.interruptions} ${r.interruptions === 1 ? "time" : "times"}` : "",
  ].filter(Boolean);

  return (
    <div className="engagement">
      {choices.length > 1 ? (
        <label className="engagement-version">
          <span className="caption">Version</span>{" "}
          <select value={r.version} onChange={(e) => setVersion(e.target.value)}>
            {choices.map((v) => (
              <option key={v} value={v}>
                {v === r.current ? `${v} (current)` : v}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {!r.measured ? (
        // An owner who has just read it must not take this for a fault: their own reading is never measured (ADR 0062).
        <p className="empty-state">
          Nobody else's reading of {r.version === r.current ? "this version" : r.version} has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.
        </p>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-tile">
              <div className="stat-value">{r.sessions}</div>
              <div className="stat-label">sessions measured</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{readingTime(r.msPerSession)}</div>
              <div className="stat-label">reading, per session</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{percent(r.reachedEnd, r.sessions)}</div>
              <div className="stat-label">reached the end</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{rage + dead}</div>
              <div className="stat-label">
                rage and dead clicks{r.coverage.pointer < r.sessions ? ` · in ${r.coverage.pointer} of ${r.sessions} sessions` : ""}
              </div>
            </div>
          </div>
          <p className="caption engagement-note">
            {devicesLine(r.devices)}
            {actions.length ? ` · ${actions.join(" · ")}` : ""}
          </p>
          {coverage ? <p className="caption engagement-note">{coverage}</p> : null}

          <h3 className="engagement-heading">Each {sectionsNoun(r.layout).toLowerCase()}</h3>
          <SectionsTable r={r} onGo={onGo} />

          <h3 className="engagement-heading">How far down readers got</h3>
          <DropOff r={r} />

          <h3 className="engagement-heading">What readers clicked</h3>
          <Clicked r={r} onGo={onGo} />

          {r.links.length ? (
            <>
              <h3 className="engagement-heading">Links followed</h3>
              <ul className="activity-feed">
                {r.links.slice(0, TOP_LINKS).map((l) => (
                  <li key={l.href} className="activity-row">
                    <span className="engagement-href" title={l.href}>{l.href}</span>
                    <span className="caption">{l.out ? "leaves the document" : "within it"}</span>
                    <span className="activity-when">{l.n} {l.n === 1 ? "time" : "times"}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {r.media.length ? (
            <>
              <h3 className="engagement-heading">Video and audio</h3>
              <ul className="activity-feed">
                {r.media.map((m) => (
                  <li key={`${m.section}:${m.label}`} className="activity-row">
                    <span>{m.label || (m.kind === "video" ? "A video" : "A recording")}</span>
                    <span className="caption">
                      played {m.plays} {m.plays === 1 ? "time" : "times"} · {readingTime(m.ms)} in all · finished {m.ended} {m.ended === 1 ? "time" : "times"}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}

      {r.measured ? <h3 className="engagement-heading">Sessions</h3> : null}
      {failed ? <p className="field-error">{failed}</p> : null}
      {r.measured ? <Sessions r={r} items={items} next={next} more={more} onMore={loadMore} /> : null}
    </div>
  );
}
