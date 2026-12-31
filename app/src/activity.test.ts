// SPDX-License-Identifier: Apache-2.0
// Each Activity row in words, and what acted named for what it was (SPEC §17, ADR 0023).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeActivity, subjectOf, type ActivityItem } from "./activity";
import { isAutomated, viaOf } from "./provenance";

const row = (over: Partial<ActivityItem>): ActivityItem => ({ id: "x", type: "read", at: "2026-10-29T12:00:00.000Z", ...over });

describe("what acted", () => {
  it("is the label stored with the action, and nothing for a person in the browser", () => {
    expect(viaOf({ channel: "cli", via: "CLI on mbp" })).toBe("CLI on mbp");
    expect(viaOf({ channel: "app", via: "“Claude” (connected app)" })).toBe("“Claude” (connected app)");
    expect(viaOf({ channel: "web" })).toBeNull();
    expect(viaOf(undefined)).toBeNull();
    expect(isAutomated({ channel: "web" })).toBe(false);
  });

  it("falls back to plain words for a record written before labels were stored", () => {
    expect(viaOf({ channel: "mcp" })).toBe("MCP");
    expect(viaOf({ channel: "cli" })).toBe("the command line");
    expect(viaOf({ channel: "operator" })).toBe("an operator script");
  });

  it("names every record exactly as the server does (via-vectors.json)", () => {
    const file = join(__dirname, "..", "..", "functions", "test", "fixtures", "via-vectors.json");
    const { cases } = JSON.parse(readFileSync(file, "utf8")) as { cases: Array<{ name: string; actor: { channel?: string; via?: string } | null; via: string | null }> };
    expect(cases.length).toBeGreaterThan(5);
    for (const c of cases) expect(viaOf(c.actor), c.name).toBe(c.via);
  });
});

describe("whose scripts run", () => {
  it("says a team without naming it, since only its members may know its name, and everyone otherwise", () => {
    expect(describeActivity(row({ type: "doc.trust", trusted: true, teams: ["t1"] }))).toBe("let its scripts run for a team");
    expect(describeActivity(row({ type: "doc.trust", trusted: false, teams: ["t1", "t2"] }))).toBe("stopped its scripts running for 2 teams");
    expect(describeActivity(row({ type: "doc.trust", trusted: true }))).toBe("let its scripts run for everyone");
  });
});

describe("each row in words", () => {
  it("says how a version arrived, not just that one did", () => {
    expect(describeActivity(row({ type: "version.published", origin: "upload" }))).toBe("uploaded a version");
    expect(describeActivity(row({ type: "version.published", origin: "edit" }))).toBe("published a version from the editor");
    expect(describeActivity(row({ type: "version.published", origin: "fork" }))).toBe("made this document, as a fork");
  });

  it("names nobody for a fork, and an operator for a withdrawal", () => {
    expect(subjectOf(row({ type: "fork.created", by: "someone@example.com" }))).toBe("Someone");
    expect(subjectOf(row({ type: "version.withdrawn", channel: "operator" }))).toBe("An operator");
    expect(subjectOf(row({ type: "version.withdrawn" })), "a withdrawal from before its actor was stored").toBe("An operator");
  });

  it("shows an account that moved address as moving, not as granting itself access", () => {
    const moved = row({ type: "access.changed", by: "new@example.com", added: ["new@example.com"], removed: ["old@example.com"], reason: "address-moved" });
    expect(`${subjectOf(moved)} ${describeActivity(moved)}`).toBe("old@example.com moved to new@example.com");
    const granted = row({ type: "access.changed", by: "own@example.com", added: ["a@example.com"], removed: ["b@example.com"] });
    expect(describeActivity(granted)).toBe("gave a@example.com access and removed b@example.com");
  });

  it("says a file's name changed as its file, apart from its title", () => {
    const renamed = row({ type: "file.renamed", by: "own@example.com", channel: "github", via: "GitHub, pushed by @dana-k (1a2b3c4)", automated: true, from: "guide.md", to: "Field Guide.md" });
    expect(describeActivity(renamed)).toBe("renamed its file to Field Guide.md");
    expect(describeActivity(row({ type: "doc.renamed", to: "Field Guide" }))).toBe("renamed it to “Field Guide”");
    expect(viaOf(renamed)).toBe("GitHub, pushed by @dana-k (1a2b3c4)");
    expect(viaOf({ channel: "github" })).toBe("GitHub");
  });

  it("says a dropped draft in four forms: merged or closed, with or without who did it", () => {
    const base = { type: "draft.dropped", by: "own@example.com", channel: "github", automated: true, pr: 7, conn: "c1" } as const;
    expect(describeActivity(row({ ...base, merged: true, login: "dana-k" }))).toBe("dropped the draft when pull request #7 was merged by @dana-k");
    expect(describeActivity(row({ ...base, merged: false, login: "dana-k" }))).toBe("dropped the draft when pull request #7 was closed by @dana-k");
    expect(describeActivity(row({ ...base, merged: true }))).toBe("dropped the draft when pull request #7 was merged");
    expect(describeActivity(row({ ...base, merged: false }))).toBe("dropped the draft when pull request #7 was closed");
    // The mapping owner is the subject, as for a file GitHub renamed.
    expect(subjectOf(row({ ...base, merged: true }))).toBe("own@example.com");
  });

  it("says an address changed as an address, never as a move between folders", () => {
    expect(describeActivity(row({ type: "doc.addressed", from: "plan", to: "q3-plan" }))).toBe("changed its address from /d/plan to /d/q3-plan");
  });

  it("says a document went to the Trash, and with which folder, and came back", () => {
    expect(describeActivity(row({ type: "doc.trashed" }))).toBe("moved it to the Trash");
    expect(describeActivity(row({ type: "doc.trashed", with: { folderId: "f", name: "Q3 plans" } }))).toBe("moved it to the Trash with the folder “Q3 plans”");
    expect(describeActivity(row({ type: "doc.restored" }))).toBe("restored it from the Trash");
  });

  it("says a date passed and what that did, with the date as its subject", () => {
    // The hourly job made it private (SPEC §17): nobody did, so the row must
    // not read as a person or as an agent.
    const expired = (extra: Partial<ActivityItem>) =>
      row({ type: "doc.expired", channel: "system", via: "its end date", automated: true, expiresAt: 1_900_000_000_000, ...extra });
    const line = (item: ActivityItem) => `${subjectOf(item)} ${describeActivity(item)}`;
    expect(line(expired({ from: "public" }))).toBe("Its end date passed: it is now private");
    expect(line(expired({ from: "unlisted" }))).toBe("Its end date passed: it is now private, and its link stopped working");
    expect(line(expired({ from: "public", endedOpenEditing: true }))).toBe("Its end date passed: it is now private, and open editing is off");
    expect(line(expired({ from: "unlisted", endedOpenEditing: true }))).toBe(
      "Its end date passed: it is now private, its link stopped working, and open editing is off",
    );
    expect(line(expired({ from: "private" }))).toBe("Its end date passed, and was cleared");
  });

  it("says what setting a date will do", () => {
    expect(describeActivity(row({ type: "doc.expiry", to: Date.UTC(2031, 2, 4, 12) }))).toMatch(/^set it to go private on /);
    expect(describeActivity(row({ type: "doc.expiry", to: null }))).toBe("removed its end date");
  });

  it("counts an agent's repeated reads, and says who read without an account", () => {
    expect(describeActivity(row({ type: "read", automated: true, reads: 3 }))).toBe("read it 3 times");
    expect(subjectOf(row({ type: "read", by: null }))).toBe("Somebody without an account");
  });

  it("says a read came through an embed on another site", () => {
    expect(describeActivity(row({ type: "read", embedded: true }))).toBe("read it in an embed");
    expect(describeActivity(row({ type: "read" }))).toBe("read it");
  });

  it("quotes what a thread or suggestion is about, briefly", () => {
    const long = "word ".repeat(40);
    expect(describeActivity(row({ type: "thread.opened", quote: long })).length).toBeLessThan(80);
    expect(describeActivity(row({ type: "suggestion.opened", quote: "old", replacement: "new" }))).toBe("suggested replacing “old” with “new”");
  });
});

describe("a document filed in somebody's own folder (ADR 0055)", () => {
  const filed = (data: Partial<ActivityItem>) => describeActivity({ id: "e", type: "doc.placed", at: null, ...data });
  it("says where, and what that folder’s people get, if anything", () => {
    expect(filed({ from: null, to: { id: "f", path: "Mine/Design" }, role: "viewer" })).toBe("filed it in Mine/Design, where its people can read it");
    expect(filed({ from: null, to: { id: "f", path: "Mine" }, role: null })).toBe("filed it in Mine");
    expect(filed({ from: { id: "a", path: "Old" }, to: { id: "b", path: "New" }, role: "editor" })).toBe("filed it in New instead of Old, where its people can edit it");
    expect(filed({ from: { id: "a", path: "Old" }, to: null })).toBe("took it out of Old");
  });
});
