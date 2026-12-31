// SPDX-License-Identifier: Apache-2.0
// What a pasted list holds, which team a name means, and what a team was given (SPEC §18).

import { describe, expect, it } from "vitest";
import { countShares, memberState, orderedMembers, parsePeople, pickPrincipal, sharedWithTeam, teamLabels } from "./teams";
import type { DocMeta, FolderMeta, TeamMeta } from "./types";

const team = (over: Partial<TeamMeta>): TeamMeta =>
  ({ teamId: "t1", name: "Design", slug: "design", ownerUid: "u", ownerEmail: "ana@example.com", admins: [], members: ["ana@example.com"], ...over }) as TeamMeta;

describe("parsePeople", () => {
  it.each([
    ["one address", "bo@example.com", ["bo@example.com"]],
    ["commas and new lines", "bo@example.com,\ncy@example.com\n", ["bo@example.com", "cy@example.com"]],
    ["spaces alone", "bo@example.com cy@example.com", ["bo@example.com", "cy@example.com"]],
    ["what a mail app copies", "Bo Lee <bo@example.com>, Cy <CY@example.com>", ["bo@example.com", "cy@example.com"]],
    ["names the wrong way round", "Lee, Bo <bo@example.com>; Kim, Cy <cy@example.com>", ["bo@example.com", "cy@example.com"]],
    ["the same person twice", "bo@example.com, BO@example.com", ["bo@example.com"]],
    ["a sentence's full stop", "bo@example.com.", ["bo@example.com"]],
  ])("reads %s", (_what, text, emails) => {
    expect(parsePeople(text)).toEqual({ emails, bad: [] });
  });

  it("names what is not an address, and keeps the rest", () => {
    expect(parsePeople("bo@example.com, cy@, dana")).toEqual({ emails: ["bo@example.com"], bad: ["cy@", "dana"] });
  });
});

describe("a team picked by name", () => {
  const ana = team({});
  const bo = team({ teamId: "t2", ownerEmail: "bo@example.com" });

  it("is stored by id, whatever the case", () => {
    expect(pickPrincipal(" design ", [ana])).toEqual({ kind: "principal", principal: "team:t1" });
    expect(pickPrincipal("team:zz", [ana])).toEqual({ kind: "principal", principal: "team:zz" });
    expect(pickPrincipal("Bo@Example.com", [ana])).toEqual({ kind: "principal", principal: "bo@example.com" });
    expect(pickPrincipal("Sales", [ana])).toEqual({ kind: "unknown" });
  });

  it("is never guessed when two share the name, in either order", () => {
    for (const teams of [[ana, bo], [bo, ana]]) {
      const picked = pickPrincipal("Design", teams);
      expect(picked.kind).toBe("ambiguous");
      expect(pickPrincipal("Design (bo@example.com)", teams)).toEqual({ kind: "principal", principal: "team:t2" });
      expect(pickPrincipal("Design (ana@example.com)", teams)).toEqual({ kind: "principal", principal: "team:t1" });
    }
  });

  it("gets a label of its own even with one name and one owner", () => {
    const again = team({ teamId: "t3" });
    const bigger = team({ teamId: "t4", members: ["ana@example.com", "bo@example.com"] });
    const labels = teamLabels([ana, again, bigger, bo]);
    expect(new Set([...labels.values()].map((t) => t.teamId))).toEqual(new Set(["t1", "t2", "t3", "t4"]));
    for (const [label, t] of labels) expect(pickPrincipal(label, [ana, again, bigger, bo])).toEqual({ kind: "principal", principal: `team:${t.teamId}` });
  });
});

describe("what a team is and has", () => {
  it("lists its owner, its admins, then everybody by address", () => {
    const t = team({ admins: ["zoe@example.com"], members: ["cy@example.com", "bo@example.com", "zoe@example.com", "ana@example.com"] });
    expect(orderedMembers(t)).toEqual(["ana@example.com", "zoe@example.com", "bo@example.com", "cy@example.com"]);
  });

  it("says somebody is waiting only when it knows", () => {
    const t = team({ people: [{ email: "ana@example.com", uid: "u" }, { email: "bo@example.com", uid: null }] });
    expect(memberState(t, "ana@example.com")).toEqual({ uid: "u", waiting: false });
    expect(memberState(t, "bo@example.com")).toEqual({ uid: null, waiting: true });
    // In it from before the list was kept: nothing is known, so nothing is said.
    expect(memberState(t, "cy@example.com")).toEqual({ uid: null, waiting: false });
    expect(memberState(team({}), "ana@example.com")).toEqual({ uid: null, waiting: false });
  });

  it("reads what it was given off the records, at the highest role", () => {
    const docs = [
      { docId: "d1", title: "Plan", viewers: ["team:t1"], editors: ["team:t1"] },
      { docId: "d2", title: "Notes", viewers: ["team:t2", "bo@example.com"] },
      { docId: "d3", title: "Brief", viewers: ["team:t1"] },
    ] as unknown as DocMeta[];
    const folders = [{ folderId: "f1", name: "Launch", editors: ["team:t1"] }] as unknown as FolderMeta[];
    const shares = sharedWithTeam("t1", docs, folders);
    expect(shares.docs.map((d) => [d.item.title, d.role])).toEqual([["Brief", "viewer"], ["Plan", "editor"]]);
    expect(shares.folders.map((f) => [f.item.name, f.role])).toEqual([["Launch", "editor"]]);
    expect(countShares(shares)).toBe("2 documents and 1 folder");
    expect(countShares(sharedWithTeam("t9", docs, folders))).toBe("");
  });
});
