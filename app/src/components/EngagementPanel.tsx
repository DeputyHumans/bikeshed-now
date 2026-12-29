// SPDX-License-Identifier: Apache-2.0
// How each part of a version was read, for its owner: sections, drop-off, what readers clicked and tapped, and every session, for every reader or one input's (SPEC §4 "Engagement", ADR 0062).

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "./Spinner";
import { Person } from "./Person";
import { formatRelative, formatTimestamp } from "../firestore";
import { layerForInput, type Layer } from "../engagement/map";
import {
  coverageLines,
  devicesLine,
  fetchEngagement,
  GRID_COLUMN,
  INPUT_FILTERS,
  PACE_WORDS,
  percent,
  pointerColumns,
  reachedAtLeast,
  readingTime,
  sectionsNoun,
  sessionLine,
  unsplitLine,
  type EngagementReport,
  type InputFilter,
  type SectionReport,
  type SessionRow,
  type TargetReport,
} from "../engagement/report";

/**
 * Everything here is drawn from GET /engagement, which answers the owner alone.
 * The sections table is the chart's own table view: every bar's number is
 * printed beside it, so nothing is read off a colour or a hover. One hue does
 * all the drawing, the accent, because the only thing any mark says is "how
 * much"; rage and dead clicks and taps are counts in ink, not alarms.
 *
 * A mouse's kinds and a finger's are never added together: All shows them side
 * by side, and Mouse and Touch each show only their own (SPEC §4).
 */

const TOP_TARGETS = 10;
const TOP_LINKS = 10;

function HeatGrid({ grid, label, most, verb }: { grid: number[]; label: string; most: string | null; verb: string }) {
  const max = Math.max(...grid);
  const where = most ? `the ${most}` : null;
  const said = where ? `${verb} in ${where}` : null;
  return (
    <span className="engagement-heat" role="img" aria-label={said ? `${label}: ${said}` : `${label}: none`} title={said ? `${said[0].toUpperCase()}${said.slice(1)}` : undefined}>
      {grid.map((ms, i) => (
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
  const columns = pointerColumns(r.input);
  const gridColumn = GRID_COLUMN[r.input];
  const heat = gridColumn && r.sections.some((s) => s[gridColumn.grid]) ? gridColumn : null;
  const unsplit = r.input === "all" ? unsplitLine(r.sections) : null;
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
            {columns.map((c) => (
              <th key={c.head} scope="col" className="num" title={c.title}>
                {c.head}
              </th>
            ))}
            {heat ? <th scope="col">{heat.head}</th> : null}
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
              {columns.map((c) => (
                <td key={c.head} className="num">
                  {c.cell(s)}
                </td>
              ))}
              {heat ? <td>{s[heat.grid] ? <HeatGrid grid={s[heat.grid]!} label={s.label} most={s[heat.most] ?? null} verb={heat.verb} /> : null}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {heat ? (
        <p className="caption engagement-key">
          <span className="engagement-key-ramp" aria-hidden="true" /> {heat.key}
        </p>
      ) : null}
      {unsplit ? <p className="caption engagement-note">{unsplit}</p> : null}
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

const PRESSED: Record<InputFilter, { heading: string; none: string; unheard: string }> = {
  all: { heading: "What readers clicked or tapped", none: "Nothing was clicked or tapped.", unheard: "No clicks or taps could be measured." },
  mouse: { heading: "What readers clicked", none: "Nothing was clicked.", unheard: "No clicks could be measured." },
  touch: { heading: "What readers tapped", none: "Nothing was tapped.", unheard: "No taps could be measured." },
};

/** What a target had, each input's presses apart: "4 clicks · 1 rage · 2 dead", then a finger's. */
function pressedLine(t: TargetReport): string {
  const kind = (n: number | undefined, one: string, many: string, rage?: number, dead?: number) =>
    n || rage || dead ? [`${n ?? 0} ${n === 1 ? one : many}`, rage ? `${rage} rage` : "", dead ? `${dead} dead` : ""].filter(Boolean).join(" · ") : "";
  return [
    kind(t.clicks, "click", "clicks", t.rageClicks, t.deadClicks),
    kind(t.taps, "tap", "taps", t.rageTaps, t.deadTaps),
    kind(t.clicksOrTaps, "click or tap", "clicks or taps", t.rageClicksOrTaps, t.deadClicksOrTaps),
  ]
    .filter(Boolean)
    .join(" — ") || "only the mouse over it";
}

function Clicked({ r, onGo }: { r: EngagementReport; onGo: () => void }) {
  const shown = r.targets.slice(0, TOP_TARGETS);
  const words = PRESSED[r.input];
  if (shown.length === 0) return <p className="empty-state">{r.coverage.pointer ? words.none : words.unheard}</p>;
  return (
    <ul className="activity-feed">
      {shown.map((t) => (
        <li key={`${t.section}:${t.d}`} className="activity-row">
          <code className="engagement-target">{t.d || "the page"}</code>
          <span className="caption">
            in <SectionLink s={r.sections[t.section]} docId={r.docId} version={r.version} current={r.current} onGo={onGo} />
          </span>
          <span className="activity-when">{pressedLine(t)}</span>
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
                {!s.observed.pointer ? <p className="caption">Clicks and taps couldn't be measured in this session.</p> : null}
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

/** The tile that sums frustration, by input: a mouse's and a finger's side by side, never added. */
function frustrationTile(r: EngagementReport): { value: string; label: string } {
  const sum = (a: keyof SectionReport, b: keyof SectionReport) => r.sections.reduce((n, s) => n + ((s[a] as number | undefined) ?? 0) + ((s[b] as number | undefined) ?? 0), 0);
  const clicks = sum("rageClicks", "deadClicks");
  const taps = sum("rageTaps", "deadTaps");
  if (r.input === "mouse") return { value: String(clicks), label: "rage and dead clicks" };
  if (r.input === "touch") return { value: String(taps), label: "rage and dead taps" };
  return { value: `${clicks} · ${taps}`, label: "rage and dead clicks · taps" };
}

export function EngagementPanel({
  docId,
  onGo,
  shownVersion,
  onShowMap,
}: {
  docId: string;
  onGo: () => void;
  /** The version on screen behind the dialog: the map is drawn over that one only. */
  shownVersion?: string | null;
  /** Closes the dialog and draws the map over the page, from the filter's input. */
  onShowMap?: (pick: { version: string; layer: Layer }) => void;
}) {
  const [version, setVersion] = useState<string | null>(null);
  const [input, setInput] = useState<InputFilter>("all");
  const [report, setReport] = useState<EngagementReport | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [items, setItems] = useState<SessionRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(null);
    fetchEngagement(docId, { version, sessions: true, input })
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
  }, [docId, version, input]);

  const loadMore = () => {
    if (!next || more || !report) return;
    setMore(true);
    fetchEngagement(docId, { version: report.version, sessions: true, before: next, input: report.input })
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
  const frustration = frustrationTile(r);
  const coverage = coverageLines(r);
  const who = r.input === "mouse" ? "Mouse and pen readers" : r.input === "touch" ? "Touch readers" : null;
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

      <div className="pane-toggle" role="group" aria-label="Whose reading" style={{ display: "inline-flex", marginBottom: "var(--s-2)" }}>
        {INPUT_FILTERS.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={input === value} onClick={() => setInput(value)}>
            {label}
          </button>
        ))}
      </div>
      {onShowMap && r.measured ? (
        r.version === shownVersion ? (
          <button type="button" className="btn btn-sm engagement-show-map" onClick={() => onShowMap({ version: r.version, layer: layerForInput(r.input) })}>
            Show on the page
          </button>
        ) : (
          <p className="caption engagement-note">Open version {r.version} to see where its readers’ pointers were on the page.</p>
        )
      ) : null}
      {who ? (
        <p className="caption engagement-note">
          {who} only: {r.sessions} of the {r.coverage.byInput} {r.coverage.byInput === 1 ? "session" : "sessions"} told apart by what they read with. Links, video and the sessions below are every reader's.
        </p>
      ) : null}

      {!r.measured ? (
        // An owner who has just read it must not take this for a fault: their own reading is never measured (ADR 0062).
        <p className="empty-state">
          {who ? `No ${who.toLowerCase()}' reading` : "Nobody else's reading"} of {r.version === r.current ? "this version" : r.version} has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.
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
              <div className="stat-value">{frustration.value}</div>
              <div className="stat-label">{frustration.label}</div>
            </div>
          </div>
          <p className="caption engagement-note">
            {devicesLine(r.devices)}
            {actions.length ? ` · ${actions.join(" · ")}` : ""}
          </p>
          {coverage.map((line) => (
            <p key={line} className="caption engagement-note">
              {line}
            </p>
          ))}

          <h3 className="engagement-heading">Each {sectionsNoun(r.layout).toLowerCase()}</h3>
          <SectionsTable r={r} onGo={onGo} />

          <h3 className="engagement-heading">How far down readers got</h3>
          <DropOff r={r} />

          <h3 className="engagement-heading">{PRESSED[r.input].heading}</h3>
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
