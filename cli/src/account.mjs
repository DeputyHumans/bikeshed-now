// SPDX-License-Identifier: Apache-2.0
// What `whoami` and `stats` print: an account, the credential in use, and what the account holds (SPEC §19).

import { CONFIG_PATH, readConfig } from "./config.mjs";
import { printable } from "./client.mjs";
import { megabytes } from "./folder.mjs";

const number = (n) => Number(n ?? 0).toLocaleString("en-US");
const counted = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;

/** A reading time, as a person says it. */
export function duration(ms) {
  if (ms > 0 && ms < 60_000) return "under a minute";
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${number(hours)} h` : `${number(hours)} h ${rest} min`;
}

/** Labels and values in two columns, as wide as the longest label. */
function rows(pairs) {
  const width = Math.max(...pairs.map(([label]) => label.length));
  return pairs.map(([label, value]) => `  ${label.padEnd(width)}  ${value}`);
}

/**
 * Where the token came from. A flag or a variable outranks the saved sign-in
 * without a word (`resolveAuth`), which is the usual reason a command acts as
 * somebody unexpected.
 */
function tokenFrom(from) {
  if (from === "saved") return `the saved sign-in (${CONFIG_PATH})`;
  const name = from === "flag" ? "--token" : "BIKESHED_TOKEN";
  return readConfig().token ? `${name}, which comes before the saved sign-in` : name;
}

export function whoamiLines({ origin, email, credential, from }) {
  const made = credential?.createdAt ? `, made ${credential.createdAt.slice(0, 10)}` : "";
  return [
    email ? `${printable(email)} on ${origin}` : `Signed in to ${origin}, which is too old to say as whom`,
    ...rows([
      ...(credential?.via ? [["Signed in with", `${printable(credential.via)}${made}`]] : []),
      ["Token from", tokenFrom(from)],
    ]),
  ];
}

/** Why a token was refused, as far as this computer can tell, and what to do about it. */
export function refusal(origin, from) {
  const saved = readConfig();
  const which = { flag: "the token in --token", environment: "the token in BIKESHED_TOKEN" }[from] ?? "the saved sign-in";
  const home = String(saved.origin ?? "").replace(/\/+$/, "");
  const why =
    from === "saved" && home && home !== origin
      ? `The saved sign-in is for ${home}.`
      : "It was revoked, or belongs to another deployment.";
  const then = from === "environment" && saved.token ? "Unset it to use the saved sign-in." : "Run `bikeshed login`.";
  return `${origin} did not accept ${which}. ${why} ${then}`;
}

export function statsLines({ origin, email, owned, sizes, readableBy, reading, largest, trash, sharedWithYou }) {
  const items = owned.documents + owned.templates + owned.designs;
  // Short of the whole when time ran out, so it never reads as the whole.
  const least = sizes.complete ? "" : "at least ";
  const others = [
    ...(owned.templates ? [counted(owned.templates, "template")] : []),
    ...(owned.designs ? [counted(owned.designs, "design system")] : []),
  ].join(" and ");

  const lines = [
    `${printable(email)} on ${origin}`,
    ...rows([
      ["Documents", items === 0 ? "none yet. `bikeshed publish <file>` to start." : `${number(owned.documents)}${others ? `, plus ${others}` : ""}`],
      ["Folders", number(owned.folders)],
      ...(items > 0
        ? [
            ["Versions", `${least}${number(owned.versions)}`],
            ["Size", `${least}${megabytes(sizes.stored)} stored, ${megabytes(sizes.current)} in current versions`],
          ]
        : []),
      ["Shared with you", `${counted(sharedWithYou.documents, "document")} and ${counted(sharedWithYou.folders, "folder")}`],
    ]),
  ];
  if (!sizes.complete) {
    lines.push("", `  Only ${number(sizes.measured)} of ${number(sizes.of)} were measured before time ran out: the real versions, sizes and largest may be more.`);
  }

  if (items > 0) {
    lines.push(
      "",
      "Who can read them",
      `  ${[
        `Only you ${number(readableBy.onlyYou)}`,
        `People you share with ${number(readableBy.people)}`,
        `Anyone with the link ${number(readableBy.unlisted)}`,
        `Public ${number(readableBy.public)}`,
      ].join(" · ")}`,
    );
    if (readableBy.withEndDate) lines.push(`  ${readableBy.withEndDate === 1 ? "1 has an end date" : `${number(readableBy.withEndDate)} have an end date`}`);
    lines.push("", "Reading", `  ${counted(reading.views, "view")} · ${duration(reading.ms)} · ${counted(reading.agentReads, "read")} by agents`);
  }

  if (largest.length > 0) {
    const table = largest.map((d) => [megabytes(d.bytes), counted(d.versions, "version"), printable(d.address), printable(d.title)]);
    const wide = (i) => Math.max(...table.map((r) => r[i].length));
    lines.push("", "Largest", ...table.map(([size, versions, address, title]) => `  ${size.padStart(wide(0))}  ${versions.padEnd(wide(1))}  ${address.padEnd(wide(2))}  ${title}`));
  }

  if (trash.items > 0 || trash.folders > 0) {
    const what = [...(trash.items ? [counted(trash.items, "item")] : []), ...(trash.folders ? [counted(trash.folders, "folder")] : [])].join(" and ");
    lines.push("", "In the Trash", `  ${what}${trash.items ? `, ${least}${megabytes(trash.bytes)}` : ""}`);
  }
  return lines;
}
