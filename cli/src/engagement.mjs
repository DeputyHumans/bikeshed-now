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
export function engagementLines(r, { ref = r.id, more = null } = {}) {
  const which = r.version === r.current ? `${r.version}, the current version` : r.version;
  const lines = [`How ${printable(r.address ?? r.id)} was read: ${which}`];
  if (r.url) lines.push(r.url);
  if (!r.measured) {
    lines.push("", `Nobody else's reading of ${r.version} has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.`);
    if (r.versions.length) lines.push(`Measured: ${r.versions.join(", ")}.`);
    return lines;
  }

  const frustrated = r.sections.reduce((n, s) => n + s.rage + s.dead, 0);
  const devices = DEVICES.filter(([k]) => r.devices[k] > 0).map(([k, one, many]) => `${number(r.devices[k])} ${r.devices[k] === 1 ? one : many}`);
  lines.push(
    "",
    `  ${counted(r.sessions, "session")} · ${readingTime(r.msPerSession)} each · ${percent(r.reachedEnd, r.sessions)} reached the end · ${devices.join(", ")}`,
    `  ${counted(frustrated, "rage or dead click", "rage and dead clicks")}, in the ${counted(r.coverage.pointer, "session")} that could report clicks`,
  );
  const also = [
    ...(r.prints ? [`printed ${counted(r.prints, "time")}`] : []),
    ...(r.downloads ? [`downloaded ${counted(r.downloads, "time")}`] : []),
    ...(r.interruptions ? [`readers left and came back ${counted(r.interruptions, "time")}`] : []),
  ];
  if (also.length) lines.push(`  ${also.join(" · ")}`);
  if (r.coverage.pointer < r.coverage.sessions) {
    const silent = r.coverage.sessions - r.coverage.pointer;
    lines.push(`  ${counted(silent, "session")} could not report clicks or the mouse: Safari and iPhones report none from a document whose scripts are off.`);
  }

  const noun = r.layout === "slides" ? "Slide" : r.layout === "bands" ? "Part" : "Section";
  lines.push(
    "",
    ...table(
      [noun, "Time", "Per reader", "Pace", "Reached", "Selected", "Clicks", "Rage·dead", "Mouse"],
      r.sections.map((s) => [
        printable(s.label || `${s.index + 1}`, 40),
        percent(s.ms, r.ms),
        readingTime(s.msPerReader),
        s.pace ?? "—",
        percent(s.reached, r.sessions),
        s.selections ? number(s.selections) : "",
        s.clicks ? number(s.clicks) : "",
        s.rage || s.dead ? `${number(s.rage)}·${number(s.dead)}` : "",
        s.restedMost ?? "",
      ]),
      new Set([1, 2, 4, 5, 6, 7]),
    ),
  );

  lines.push("", `  How far down: ${[1, 3, 5, 7, 9, 10].map((t) => `past ${t * 10}% ${percent(reachedAtLeast(r.depth, t), 1)}`).join(" · ")}`);

  const section = (i) => printable(r.sections[i]?.label || `${i + 1}`, 40);
  if (r.targets.length) {
    lines.push("", "What was clicked");
    for (const t of r.targets.slice(0, 10)) {
      const what = [counted(t.clicks, "click"), ...(t.rage ? [`${number(t.rage)} rage`] : []), ...(t.dead ? [`${number(t.dead)} dead`] : [])].join(" · ");
      lines.push(`  ${printable(t.d, 60)}  in “${section(t.section)}”  ${what}`);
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
    lines.push("", "Sessions, newest first");
    if (!r.sessionList.items.length) lines.push("  None listed.");
    for (const s of r.sessionList.items) {
      const who = s.reader ? printable(s.reader) : s.signedIn ? "a former account" : "anonymous";
      const parts = [
        readingTime(s.ms),
        ...(s.depth >= 0 ? [`${s.depth * 10}% down`] : []),
        ...(s.exit >= 0 && r.sections[s.exit] ? [`left at “${section(s.exit)}”`] : []),
        ...(s.rage ? [counted(s.rage, "rage click")] : []),
        ...(s.embedded ? ["in an embed"] : []),
        `on ${DEVICE_ONE[s.device] ?? "a computer"}`,
      ];
      lines.push(`  ${(s.startedAt ?? "").slice(0, 16).replace("T", " ")}  ${who}  ${parts.join(" · ")}`);
    }
    if (r.sessionList.next) lines.push(`  Earlier: ${more ?? `bikeshed engagement ${ref} --sessions`} --cursor ${r.sessionList.next}`);
  }
  return lines;
}
