// SPDX-License-Identifier: Apache-2.0
// The team pages: who is in one, what it opens, and what each kind of member may do about it (SPEC §18).

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, FolderMeta, TeamMeta } from "../types";

const on = vi.hoisted(() => ({
  teams: null as ((t: TeamMeta[], fromCache?: boolean) => void) | null,
  // What a listener opened by a later page answers with, as the real one replays.
  replay: null as TeamMeta[] | null,
  docs: null as ((d: DocMeta[]) => void) | null,
  folders: null as ((f: FolderMeta[]) => void) | null,
}));
const who = vi.hoisted(() => ({ email: "ana@example.com", uid: "u-ana" }));
const post = vi.hoisted(() => vi.fn(async (_path: string, _body: Record<string, unknown>): Promise<unknown> => ({ ok: true })));
vi.mock("../api", () => ({ post, get: vi.fn(async () => ({})) }));
vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: who.uid }, emailLower: who.email }) }));
vi.mock("../firestore", () => ({
  listMyTeams: (_e: string, cb: NonNullable<typeof on.teams>) => {
    on.teams = cb;
    if (on.replay) queueMicrotask(() => cb(on.replay!, false));
    return () => {};
  },
  listMyDocs: (_e: string, cb: typeof on.docs) => { on.docs = cb; return () => {}; },
  listMyFolders: (_e: string, cb: typeof on.folders) => { on.folders = cb; return () => {}; },
}));
vi.mock("../people", () => ({
  usePeople: () => {},
  givenName: ({ uid }: { uid?: string | null }) => (uid === "u-bo" ? "Bo Lee" : null),
  personLabel: ({ email }: { email: string }) => email,
}));
vi.mock("../components/Person", () => ({ Person: ({ email }: { email: string }) => <span>{email}</span> }));
vi.mock("../components/FolderTree", () => ({ FolderTree: ({ page }: { page: string }) => <nav aria-label="Folders" data-page={page} /> }));

import { Team } from "./Team";
import { Teams } from "./Teams";
import { ToastProvider } from "../components/Toast";

const DESIGN = {
  teamId: "t1",
  name: "Design",
  slug: "design",
  ownerUid: "u-ana",
  ownerEmail: "ana@example.com",
  admins: ["bo@example.com"],
  members: ["ana@example.com", "bo@example.com", "cy@example.com", "dana@example.com"],
  people: [
    { email: "ana@example.com", uid: "u-ana" },
    { email: "bo@example.com", uid: "u-bo" },
    { email: "cy@example.com", uid: null },
  ],
} as unknown as TeamMeta;
const DOCS = [
  { docId: "d1", title: "Plan", ownerEmail: "ana@example.com", viewers: ["team:t1"], members: ["ana@example.com", "eve@example.com"] },
  { docId: "d2", title: "Brief", ownerEmail: "bo@example.com", editors: ["team:t1"], members: ["ana@example.com"] },
  { docId: "d3", title: "Private", ownerEmail: "ana@example.com", members: ["ana@example.com"] },
] as unknown as DocMeta[];
const FOLDERS = [{ folderId: "f1", name: "Launch", ownerEmail: "ana@example.com", viewers: ["team:t1"], members: ["ana@example.com"] }] as unknown as FolderMeta[];

let visits = 0;
function open(path: string, as: string, teams: TeamMeta[] = [DESIGN], uid?: string) {
  who.email = as;
  // A uid of its own per visit: arriving is asked once per account and page load.
  who.uid = uid ?? (as === "ana@example.com" ? "u-ana" : as === "bo@example.com" ? "u-bo" : `u-${as}-${++visits}`);
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <Routes>
          <Route path="/teams" element={<Teams />} />
          <Route path="/teams/:teamId" element={<Team />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
  act(() => {
    on.replay = teams;
    on.teams!(teams, false);
    on.docs!(DOCS);
    on.folders!(FOLDERS);
  });
}
const actions = () => {
  fireEvent.click(screen.getByRole("button", { name: "Team actions" }));
  return within(screen.getByRole("menu"));
};
const sent = (path: string) => post.mock.calls.filter(([p]) => p === path).map(([, body]) => body);

beforeEach(() => {
  on.replay = null;
  post.mockReset();
  post.mockImplementation(async () => ({ ok: true }));
});

describe("the list", () => {
  it("counts each team's people and what it was given, and links to its page", () => {
    open("/teams", "ana@example.com");
    const row = screen.getByRole("link", { name: "Design" });
    expect(row.getAttribute("href")).toBe("/teams/t1");
    expect(row.closest("li")!.textContent).toContain("4 people · 2 documents · 1 folder · yours");
    expect(screen.getByRole("link", { name: /^How teams work/ }).getAttribute("href")).toBe("/d/docs-sharing#teams");
  });

  it("makes a team with its people in it, then opens it", async () => {
    post.mockImplementation(async (path) => (path === "/team" ? { teamId: "t1", name: "Design" } : { members: [], admins: [], affected: 0 }));
    open("/teams", "ana@example.com");
    fireEvent.click(screen.getByRole("button", { name: "New team" }));
    fireEvent.change(screen.getByLabelText("Team name"), { target: { value: "Design" } });
    fireEvent.change(screen.getByLabelText("People in it"), { target: { value: "bo@example.com, Cy <cy@example.com>" } });
    fireEvent.click(screen.getByRole("button", { name: "Create team with 2 people" }));
    await screen.findByRole("heading", { name: "People" });
    expect(sent("/team")).toContainEqual({ op: "create", name: "Design" });
    expect(sent("/team-members")).toEqual([{ teamId: "t1", add: ["bo@example.com", "cy@example.com"] }]);
  });

  it("carries on with the team already made when adding its people failed", async () => {
    let refuse = true;
    post.mockImplementation(async (path) => {
      if (path === "/team") return { teamId: "t1", name: "Design" };
      if (refuse) throw new Error("Try again in a moment.");
      return {};
    });
    open("/teams", "ana@example.com");
    fireEvent.click(screen.getByRole("button", { name: "New team" }));
    fireEvent.change(screen.getByLabelText("Team name"), { target: { value: "Design" } });
    fireEvent.change(screen.getByLabelText("People in it"), { target: { value: "bo@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create team/ }));
    await screen.findByText("Try again in a moment.");
    expect((screen.getByLabelText("People in it") as HTMLTextAreaElement).value).toBe("bo@example.com");
    refuse = false;
    fireEvent.click(screen.getByRole("button", { name: /^Create team/ }));
    await screen.findByRole("heading", { name: "People" });
    expect(sent("/team").filter((b) => b.op === "create")).toHaveLength(1);
  });
});

describe("one team", () => {
  it("shows who has arrived by name, who has not, and says nothing of who it cannot know", () => {
    open("/teams/t1", "ana@example.com");
    const rows = within(screen.getByRole("region", { name: "People" })).getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(rows[0]).toContain("ana@example.com (you)");
    expect(rows[0]).toContain("Owner");
    expect(rows[1]).toContain("Bo Lee");
    expect(rows[1]).toContain("bo@example.com");
    expect(rows[2]).toContain("Hasn’t opened Bikeshed since being added");
    expect(rows[3]).toContain("dana@example.com");
    expect(rows[3]).not.toContain("Hasn’t");
  });

  it("lists what was shared with it, and what that allows", () => {
    open("/teams/t1", "ana@example.com");
    const rows = within(screen.getByRole("region", { name: "Shared with this team" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain("Launch");
    expect(rows[1]).toContain("Brief");
    expect(rows[1]).toContain("Can edit");
    expect(rows[2]).toContain("Plan");
    expect(rows[2]).toContain("Can read");
  });

  it("says what somebody loses before they are taken out, and does nothing until then", async () => {
    open("/teams/t1", "ana@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Member: change cy@example.com" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Remove from the team…" }));
    const dialog = screen.getByRole("dialog", { name: "Remove cy@example.com?" });
    expect(dialog.textContent).toContain("2 documents and 1 folder");
    expect(sent("/team-members")).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(sent("/team-members")).toEqual([{ teamId: "t1", remove: ["cy@example.com"] }]));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("adds a pasted list, and keeps it when one address is bad or the server refuses", async () => {
    open("/teams/t1", "bo@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Add people" }));
    const box = screen.getByLabelText("Add people") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "eve@example.com, fay@" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toContain("“fay@” isn’t an email address");
    expect(sent("/team-members")).toEqual([]);

    post.mockRejectedValueOnce(new Error("Try again in a moment."));
    fireEvent.change(box, { target: { value: "eve@example.com, bo@example.com, fay@example.com" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Try again in a moment.");
    expect(box.value).toBe("eve@example.com, bo@example.com, fay@example.com");

    fireEvent.click(screen.getByRole("button", { name: "Add 2 people" }));
    await waitFor(() => expect(screen.queryByLabelText("Add people")).toBeNull());
    expect(sent("/team-members").at(-1)).toEqual({ teamId: "t1", add: ["eve@example.com", "fay@example.com"] });
  });

  it("offers people already on your documents as you type", () => {
    open("/teams/t1", "ana@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Add people" }));
    const box = screen.getByLabelText("Add people") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "gil@example.com, ev" } });
    fireEvent.click(screen.getByRole("button", { name: "eve@example.com" }));
    expect(box.value).toBe("gil@example.com, eve@example.com, ");
    // Somebody in it already is not offered.
    fireEvent.change(box, { target: { value: "bo" } });
    expect(screen.queryByRole("group", { name: "People on your documents" })).toBeNull();
  });

  it("lets a member leave, and change nothing else", async () => {
    open("/teams/t1", "cy@example.com");
    expect(screen.queryByRole("button", { name: "Add people" })).toBeNull();
    expect(screen.queryByRole("button", { name: /: change / })).toBeNull();
    const menu = actions();
    expect(menu.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Leave the team…"]);
    fireEvent.click(menu.getByRole("menuitem"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Leave Design?" })).getByRole("button", { name: "Leave" }));
    await screen.findByRole("heading", { name: "Teams" });
    expect(sent("/team-members")).toEqual([{ teamId: "t1", leave: true }]);
  });

  it("offers an admin no deleting and no handing over", () => {
    open("/teams/t1", "bo@example.com");
    expect(actions().getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Rename…", "Leave the team…"]);
  });

  it("hands over to somebody who has been here, and nobody else", async () => {
    open("/teams/t1", "ana@example.com");
    const menu = actions();
    expect((menu.getByRole("menuitem", { name: /Leave the team/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(menu.getByRole("menuitem", { name: "Hand over…" }));
    const dialog = within(screen.getByRole("dialog", { name: "Hand over Design" }));
    const go = dialog.getByRole("button", { name: "Hand over" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    expect((dialog.getByRole("radio", { name: /cy@example.com/ }) as HTMLInputElement).disabled).toBe(true);
    // By the name they gave, with the address that says which Bo.
    fireEvent.click(dialog.getByRole("radio", { name: "Bo Lee bo@example.com" }));
    fireEvent.click(go);
    await waitFor(() => expect(sent("/team")).toContainEqual({ op: "handover", teamId: "t1", to: "bo@example.com" }));
  });

  it("asks before deleting, and says nothing shared is deleted with it", async () => {
    open("/teams/t1", "ana@example.com");
    fireEvent.click(actions().getByRole("menuitem", { name: "Delete the team…" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Design?" });
    expect(dialog.textContent).toContain("stay where they are");
    expect(sent("/team").some((b) => b.op === "delete")).toBe(false);
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete the team" }));
    await screen.findByRole("heading", { name: "Teams" });
    expect(sent("/team")).toContainEqual({ op: "delete", teamId: "t1" });
  });

  it("tells somebody outside it so, only once the server has answered", () => {
    render(
      <MemoryRouter initialEntries={["/teams/t9"]}>
        <ToastProvider>
          <Routes>
            <Route path="/teams/:teamId" element={<Team />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    // A list from the cache can predate the team: made a moment ago, or joined since.
    act(() => on.teams!([DESIGN], true));
    expect(screen.queryByRole("heading", { name: "No such team" })).toBeNull();
    act(() => on.teams!([DESIGN], false));
    expect(screen.getByRole("heading", { name: "No such team" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "See your teams" }).getAttribute("href")).toBe("/teams");
  });
});

describe("arriving", () => {
  it("is said once by somebody the team has not seen, and never by somebody it has", async () => {
    open("/teams/t1", "cy@example.com");
    act(() => on.teams!([{ ...DESIGN }]));
    await waitFor(() => expect(sent("/team")).toEqual([{ op: "arrive", teamId: "t1" }]));
    post.mockClear();
    // Nobody the tests above opened a page as: they would have used up its one ask.
    const known = { ...DESIGN, members: [...DESIGN.members, "gil@example.com"], people: [...DESIGN.people!, { email: "gil@example.com", uid: "u-gil" }] };
    open("/teams/t1", "gil@example.com", [known], "u-gil");
    expect(sent("/team")).toEqual([]);
  });
});

describe("scripts from a team (ADR 0066)", () => {
  const AGREED = { ...DESIGN, scripts: ["bo@example.com", "cy@example.com"] } as TeamMeta;

  it("tells a member who agreed what that means, and takes it back in one press", async () => {
    open("/teams/t1", "cy@example.com", [AGREED]);
    const section = within(screen.getByRole("region", { name: "Scripts" }));
    expect(section.getByText(/they run for you/)).toBeTruthy();
    expect(section.queryByText(/other people/)).toBeNull();
    fireEvent.click(section.getByRole("button", { name: "Stop running them" }));
    await waitFor(() => expect(sent("/team")).toContainEqual({ op: "scripts", teamId: "t1", agree: false }));
  });

  it("tells whoever runs the team how many agreed, and says nothing until somebody has", () => {
    open("/teams/t1", "ana@example.com", [AGREED]);
    expect(within(screen.getByRole("region", { name: "Scripts" })).getByText("2 of 3 other people run scripts from Design.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop running them" })).toBeNull();
  });

  it("counts the others for an admin who agreed too, and gives them their own button", () => {
    open("/teams/t1", "bo@example.com", [{ ...AGREED, admins: ["ana@example.com", "bo@example.com"], scripts: ["bo@example.com", "cy@example.com"] }]);
    const section = within(screen.getByRole("region", { name: "Scripts" }));
    expect(section.getByText("1 of 3 other people runs scripts from Design.")).toBeTruthy();
    expect(section.getByRole("button", { name: "Stop running them" })).toBeTruthy();
  });

  it("is not there for a member who never agreed, or a team nobody has", () => {
    open("/teams/t1", "dana@example.com", [AGREED]);
    expect(screen.queryByRole("region", { name: "Scripts" })).toBeNull();
  });

  it("is not there for the owner of a team nobody agreed in", () => {
    open("/teams/t1", "ana@example.com");
    expect(screen.queryByRole("region", { name: "Scripts" })).toBeNull();
  });
});
