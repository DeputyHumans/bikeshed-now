// SPDX-License-Identifier: Apache-2.0
// What `engagement` prints: how each part of a document was read, for its owner (SPEC §19, ADR 0062).

import { printable } from "./client.mjs";

const number = (n) => Number(n ?? 0).toLocaleString("en-US");
const counted = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;

/** A share as a whole percentage, never "0%" for something that happened. */
export function percent(part, whole) {
  if (!whole) return "0%";
  const p = (part / whole) * 100;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

/** Reading time to the second, because a section is read in seconds. */
export function readingTime(ms) {
  if (!(ms > 0)) return "0 s";
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

/** Sessions at or past a tenth of the way down, so the drop-off only ever falls. */
function reachedAtLeast(depth, tenth) {
  const total = depth.reduce((n, d) => n + d, 0);
  return total ? depth.slice(tenth).reduce((n, d) => n + d, 0) / total : 0;
}

/**
 * A report as this command reads it. A deployment from before clicks and taps
 * were told apart sends `clicks`, `rage` and `dead` with both in them, and no
 * `input`: they are shown as what they are, clicks or taps, never as clicks.
 */
export function asToldApart(r) {
  if (r.input) return r;
  const unsplit = ({ clicks, rage, dead, ...rest }) => ({ ...rest, clicksOrTaps: clicks ?? 0, rageClicksOrTaps: rage ?? 0, deadClicksOrTaps: dead ?? 0 });
  return {
    ...r,
    input: "all",
    sections: (r.sections ?? []).map(unsplit),
    targets: (r.targets ?? []).map(unsplit),
    ...(r.sessionList ? { sessionList: { ...r.sessionList, items: r.sessionList.items.map(unsplit) } } : {}),
  };
}

const sum = (rows, ...keys) => rows.reduce((n, row) => n + keys.reduce((m, k) => m + (row[k] ?? 0), 0), 0);
const blankZero = (n) => (n ? number(n) : "");
/** Two counts side by side, a click's and a tap's, blank when both are none. */
const pair = (a, b) => (a || b ? `${number(a ?? 0)}·${number(b ?? 0)}` : "");

/**
 * The table's pointer columns for each input: a mouse or pen's kinds, a
 * finger's, or both side by side, never one added to the other.
 */
const COLUMNS = {
  all: [
    ["Clicks", (s) => blankZero(s.clicks)],
    ["Taps", (s) => blankZero(s.taps)],
    ["Rage click·tap", (s) => pair(s.rageClicks, s.rageTaps)],
    ["Dead click·tap", (s) => pair(s.deadClicks, s.deadTaps)],
  ],
  mouse: [
    ["Clicks", (s) => blankZero(s.clicks)],
    ["Rage", (s) => blankZero(s.rageClicks)],
    ["Dead", (s) => blankZero(s.deadClicks)],
    ["Mouse over", (s) => s.restedMost ?? ""],
  ],
  touch: [
    ["Taps", (s) => blankZero(s.taps)],
    ["Rage", (s) => blankZero(s.rageTaps)],
    ["Dead", (s) => blankZero(s.deadTaps)],
    ["Swipes (sideways)", (s) => (s.swipes ? `${number(s.swipes)} (${number(s.sideSwipes ?? 0)})` : "")],
    ["Pinches", (s) => blankZero(s.pinches)],
    ["Long presses", (s) => blankZero(s.longPresses)],
    ["Finger moves", (s) => s.movedMost ?? ""],
  ],
};

/** Who a filtered report is about, and what its pointers are called. */
const WHO = {
  all: { pointer: "clicks or taps", silent: "clicks, taps or the mouse" },
  mouse: { pointer: "clicks", silent: "clicks or the mouse", readers: "Mouse and pen readers" },
  touch: { pointer: "taps", silent: "taps or finger moves", readers: "Touch readers" },
};

const DEVICES = [["desktop", "on a computer", "on computers"], ["phone", "on a phone", "on phones"], ["tablet", "on a tablet", "on tablets"]];
const DEVICE_ONE = { desktop: "a computer", phone: "a phone", tablet: "a tablet" };

/** Columns, each as wide as its widest cell; `right` names those aligned right. */
function table(head, body, right) {
  const all = [head, ...body];
  const width = head.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const cell = (r) => r.map((c, i) => (right.has(i) ? c.padStart(width[i]) : c.padEnd(width[i]))).join("  ").trimEnd();
  return all.map((r) => `  ${cell(r)}`);
}

/**
 * The report `get_engagement` gives, as a person reads it at a terminal.
 * `more` is the command that prints the page of sessions before this one.
 */
export function engagementLines(report, { ref = report.id, more = null } = {}) {
  const r = asToldApart(report);
  const input = COLUMNS[r.input] ? r.input : "all";
  const who = WHO[input];
  const which = r.version === r.current ? `${r.version}, the current version` : r.version;
  const lines = [`How ${printable(r.address ?? r.id)} was read: ${which}`];
  if (r.url) lines.push(r.url);
  if (who.readers) lines.push(`${who.readers} only: ${counted(r.sessions, "session")} of the ${number(r.coverage.byInput ?? 0)} told apart by how they read`);
  if (!r.measured) {
    const nobody = who.readers ? `No ${who.readers.toLowerCase()}' reading of ${r.version} has been measured yet.` : `Nobody else's reading of ${r.version} has been measured yet.`;
    lines.push("", `${nobody} Your own visits are left out on purpose, so what you see here is only your readers.`);
    if (r.versions.length) lines.push(`Measured: ${r.versions.join(", ")}.`);
    return lines;
  }

  const devices = DEVICES.filter(([k]) => r.devices[k] > 0).map(([k, one, many]) => `${number(r.devices[k])} ${r.devices[k] === 1 ? one : many}`);
  const sessionsThatCould = `in the ${counted(r.coverage.pointer, "session")} that could report ${who.pointer}`;
  const frustration = {
    all: `${counted(sum(r.sections, "rageClicks", "deadClicks"), "rage or dead click", "rage and dead clicks")} · ${counted(sum(r.sections, "rageTaps", "deadTaps"), "rage or dead tap", "rage and dead taps")}, ${sessionsThatCould}`,
    mouse: `${counted(sum(r.sections, "rageClicks", "deadClicks"), "rage or dead click", "rage and dead clicks")}, ${sessionsThatCould}`,
    touch: `${counted(sum(r.sections, "rageTaps", "deadTaps"), "rage or dead tap", "rage and dead taps")}, ${sessionsThatCould}`,
  }[input];
  lines.push(
    "",
    `  ${counted(r.sessions, "session")} · ${readingTime(r.msPerSession)} each · ${percent(r.reachedEnd, r.sessions)} reached the end · ${devices.join(", ")}`,
    `  ${frustration}`,
  );
  const unsplit = sum(r.sections, "clicksOrTaps");
  if (input === "all" && unsplit) {
    const rage = sum(r.sections, "rageClicksOrTaps");
    const dead = sum(r.sections, "deadClicksOrTaps");
    lines.push(`  ${counted(unsplit, "click or tap", "clicks or taps")} (${number(rage)} rage, ${number(dead)} dead) came from pages that could not yet tell the two apart`);
  }
  const also = [
    ...(r.prints ? [`printed ${counted(r.prints, "time")}`] : []),
    ...(r.downloads ? [`downloaded ${counted(r.downloads, "time")}`] : []),
    ...(r.interruptions ? [`readers left and came back ${counted(r.interruptions, "time")}`] : []),
  ];
  if (also.length) lines.push(`  ${also.join(" · ")}`);
  if (r.coverage.pointer < r.coverage.sessions) {
    const silent = r.coverage.sessions - r.coverage.pointer;
    lines.push(`  ${counted(silent, "session")} could not report ${who.silent}: Safari and iPhones report none from a document whose scripts are off.`);
  }

  const noun = r.layout === "slides" ? "Slide" : r.layout === "bands" ? "Part" : "Section";
  const columns = COLUMNS[input];
  lines.push(
    "",
    ...table(
      [noun, "Time", "Per reader", "Pace", "Reached", "Selected", ...columns.map(([head]) => head)],
      r.sections.map((s) => [
        printable(s.label || `${s.index + 1}`, 40),
        percent(s.ms, r.ms),
        readingTime(s.msPerReader),
        s.pace ?? "—",
        percent(s.reached, r.sessions),
        s.selections ? number(s.selections) : "",
        ...columns.map(([, cell]) => cell(s)),
      ]),
      // Counts line up on the right; where on the page something was most is words.
      new Set([1, 2, 4, 5, ...columns.map(([head], i) => (/over|moves/.test(head) ? -1 : 6 + i)).filter((i) => i >= 0)]),
    ),
  );

  lines.push("", `  How far down: ${[1, 3, 5, 7, 9, 10].map((t) => `past ${t * 10}% ${percent(reachedAtLeast(r.depth, t), 1)}`).join(" · ")}`);

  const section = (i) => printable(r.sections[i]?.label || `${i + 1}`, 40);
  if (r.targets.length) {
    lines.push("", { all: "What was clicked or tapped", mouse: "What was clicked", touch: "What was tapped" }[input]);
    for (const t of r.targets.slice(0, 10)) {
      const kind = (n, [one, many], rage, dead) => (n || rage || dead ? [[counted(n ?? 0, one, many), ...(rage ? [`${number(rage)} rage`] : []), ...(dead ? [`${number(dead)} dead`] : [])].join(", ")] : []);
      const what = [
        ...kind(t.clicks, ["click", "clicks"], t.rageClicks, t.deadClicks),
        ...kind(t.taps, ["tap", "taps"], t.rageTaps, t.deadTaps),
        ...kind(t.clicksOrTaps, ["click or tap", "clicks or taps"], t.rageClicksOrTaps, t.deadClicksOrTaps),
      ];
      lines.push(`  ${printable(t.d, 60)}  in “${section(t.section)}”  ${what.join(" · ") || "only the mouse over it"}`);
    }
  }
  if (r.links.length) {
    lines.push("", "Links followed");
    for (const l of r.links.slice(0, 10)) lines.push(`  ${printable(l.href, 80)}  ${counted(l.n, "time")}${l.out ? ", leaving it" : ""}`);
  }
  if (r.media.length) {
    lines.push("", "Video and audio");
    for (const m of r.media) lines.push(`  ${printable(m.label, 60)}  played ${counted(m.plays, "time")} · ${readingTime(m.ms)} in all · finished ${counted(m.ended, "time")}`);
  }

  if (r.sessionList) {
    lines.push("", input === "all" ? "Sessions, newest first" : "Sessions, newest first, whatever they read with");
    if (!r.sessionList.items.length) lines.push("  None listed.");
    for (const s of r.sessionList.items) {
      const who = s.reader ? printable(s.reader) : s.signedIn ? "a former account" : "anonymous";
      const parts = [
        readingTime(s.ms),
        ...(s.depth >= 0 ? [`${s.depth * 10}% down`] : []),
        ...(s.exit >= 0 && r.sections[s.exit] ? [`left at “${section(s.exit)}”`] : []),
        ...(s.rageClicks ? [counted(s.rageClicks, "rage click")] : []),
        ...(s.rageTaps ? [counted(s.rageTaps, "rage tap")] : []),
        ...(s.rageClicksOrTaps ? [counted(s.rageClicksOrTaps, "rage click or tap", "rage clicks or taps")] : []),
        ...(s.embedded ? ["in an embed"] : []),
        `on ${DEVICE_ONE[s.device] ?? "a computer"}`,
      ];
      lines.push(`  ${(s.startedAt ?? "").slice(0, 16).replace("T", " ")}  ${who}  ${parts.join(" · ")}`);
    }
    if (r.sessionList.next) lines.push(`  Earlier: ${more ?? `bikeshed engagement ${ref} --sessions`} --cursor ${r.sessionList.next}`);
  }
  return lines;
}
