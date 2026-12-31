// SPDX-License-Identifier: Apache-2.0
// One dialog decides who has access and who can see it (SPEC §17, §18).

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { SharePanel, type ShareTarget } from "./SharePanel";
import { ToastProvider } from "./Toast";
import { endOfDayMs } from "../expiry";
import { folderShareUrl, shareUrl, type VisibilityState } from "../visibility";
import type { AccessChange, AccessState, DocAccess, Inheritance, Placement } from "../access";
import { firstPublishNotice, readership } from "../templates";
import type { FolderMeta, InheritedGrant, InheritedReach, TeamMeta, Visibility } from "../types";

/**
 * The dialog's job is what it SENDS; the transport is stubbed. `vi.hoisted`
 * because `vi.mock`'s factory is hoisted above every other statement, and a
 * plain const would still be in the temporal dead zone.
 */
const { setAccess, setFolderAccess, setVisibility, setFolderVisibility } = vi.hoisted(() => ({
  setAccess: vi.fn(
    async (_id: string, change: AccessChange): Promise<AccessState> => ({
      viewers: (change.add ?? []).map((a) => a.principal),
      editors: [],
      members: ["owner@example.com", ...(change.add ?? []).map((a) => a.principal)],
    }),
  ),
  setFolderAccess: vi.fn(async (): Promise<AccessState> => ({ viewers: [], editors: [], members: [] })),
  // Each refuses a date in the past, as `parseExpiry` does, so a dialog that
  // echoes one back fails here the way it fails against the server.
  setVisibility: vi.fn(
    async (
      _id: string,
      visibility: Visibility,
      publicEdit: boolean,
      expiresAt?: number | null,
    ): Promise<VisibilityState> => {
      if (typeof expiresAt === "number" && expiresAt <= Date.now()) throw new Error("an expiry must be in the future");
      return {
        visibility,
        publicEdit,
        linkToken: visibility === "unlisted" ? "tok" : null,
        expiresAt: expiresAt ?? null,
      };
    },
  ),
  setFolderVisibility: vi.fn(
    async (_id: string, visibility: Visibility, expiresAt?: number | null): Promise<VisibilityState> => {
      if (typeof expiresAt === "number" && expiresAt <= Date.now()) throw new Error("an expiry must be in the future");
      return {
        visibility,
        publicEdit: false,
        linkToken: visibility === "unlisted" ? "ftok" : null,
        expiresAt: expiresAt ?? null,
      };
    },
  ),
}));

const { readAccess, inheritedFolderAccess, setReshare } = vi.hoisted(() => ({
  // What a document's GET /access answers; a test that leaves the rest out
  // stands for an older server, whose answer the dialog reads off the record.
  readAccess: vi.fn(async (_id: string): Promise<Inheritance & Partial<DocAccess>> => ({ grants: [], reach: [] })),
  inheritedFolderAccess: vi.fn(async (_id: string): Promise<Inheritance> => ({ grants: [], reach: [] })),
  setReshare: vi.fn(async (_id: string, reshare: boolean): Promise<AccessState> => ({ viewers: [], editors: [], members: ["owner@example.com"], reshare })),
}));

const { createTeam, updateTeamMembers } = vi.hoisted(() => ({
  createTeam: vi.fn(async (name: string) => ({ teamId: "t9", name })),
  updateTeamMembers: vi.fn(async (_id: string, _change: { add?: string[] }) => ({ members: [] as string[], admins: [] as string[], affected: 0 })),
}));
vi.mock("../teams", async () => ({ ...(await vi.importActual<typeof import("../teams")>("../teams")), createTeam, updateTeamMembers }));
vi.mock("../access", () => ({ setAccess, readAccess, setReshare }));
vi.mock("../folders", () => ({ setFolderAccess, inheritedFolderAccess }));
vi.mock("../visibility", async () => {
  // `shareUrl` and `visibilityStateOf` stay real; only the network call is stubbed.
  const actual = await vi.importActual<typeof import("../visibility")>("../visibility");
  return { ...actual, setVisibility, setFolderVisibility };
});
const { logEvent } = vi.hoisted(() => ({ logEvent: vi.fn() }));
vi.mock("../analytics", () => ({ logEvent }));

const DAY = 24 * 60 * 60 * 1000;
const FUTURE = Date.now() + 40 * DAY;

const DOC: ShareTarget = {
  kind: "doc",
  id: "d1",
  title: "Quarterly review",
  ownerEmail: "owner@example.com",
  viewers: [],
  editors: [],
  members: ["owner@example.com"],
};

const UNLISTED: VisibilityState = {
  visibility: "unlisted",
  publicEdit: true,
  linkToken: "tok",
  expiresAt: FUTURE,
};

const PRIVATE: VisibilityState = {
  visibility: "private",
  publicEdit: false,
  linkToken: null,
  expiresAt: null,
};

function renderShare(props: Partial<Parameters<typeof SharePanel>[0]> = {}) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <SharePanel
          target={DOC}
          teams={[]}
          isOwner
          onClose={vi.fn()}
          onChanged={vi.fn()}
          {...props}
        />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const writeText = vi.fn();
beforeEach(() => {
  // jsdom has no clipboard; `vi.restoreAllMocks` does not undo a defineProperty.
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});
afterEach(() => {
  delete (navigator as { clipboard?: unknown }).clipboard;
  vi.clearAllMocks();
});

describe("who can see it, inside the share dialog", () => {
  test("links to how sharing works, for its owner and for somebody it is shared with", () => {
    const guide = () => screen.getByRole("link", { name: /^How sharing works/ }).getAttribute("href");
    const { unmount } = renderShare({ visibility: UNLISTED });
    expect(guide()).toBe("/d/docs-sharing#who");
    unmount();
    renderShare({ visibility: UNLISTED, isOwner: false });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(guide()).toBe("/d/docs-sharing#who");
  });

  test("a document gets the three levels and the date, under the people", () => {
    renderShare({ visibility: UNLISTED });
    expect(screen.getByRole("heading", { name: "Who can see it" })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(document.querySelector("#expires-on")).toBeTruthy();
    // People first: the add field precedes the levels in the document.
    const input = document.querySelector("#share-input") as HTMLElement;
    const radio = screen.getAllByRole("radio")[0];
    expect(input.compareDocumentPosition(radio) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("a folder gets the levels, its own link and a date, and no open editing", async () => {
    // What a folder's level opens is read-only, so there is nothing to tick;
    // what it reaches is everything beneath it, and the dialog says so.
    const FOLDER_LINK: VisibilityState = { ...UNLISTED, publicEdit: false, linkToken: "ftok" };
    renderShare({ target: { ...DOC, kind: "folder", id: "f1" }, visibility: FOLDER_LINK });
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText(/everything in this folder and its subfolders can be read without an account/i)).toBeTruthy();
    expect(screen.getByText(/documents other people filed here, and anything filed here later/i)).toBeTruthy();
    expect((screen.getByLabelText("Share link") as HTMLInputElement).value).toBe(folderShareUrl("f1", FOLDER_LINK));
    expect(folderShareUrl("f1", FOLDER_LINK)).toContain("/folder/f1?k=ftok");
    expect(screen.getByText(/the folder becomes private: its link stops working for good/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /public/i }));
    await waitFor(() => expect(setFolderVisibility).toHaveBeenCalledTimes(1));
    expect(setFolderVisibility.mock.calls[0].slice(0, 2)).toEqual(["f1", "public"]);
    expect(setFolderVisibility.mock.calls[0][2]).toBeUndefined();
    expect(setVisibility).not.toHaveBeenCalled();
  });

  test("a private folder has no date to set, because its date ends only its link", () => {
    renderShare({ target: { ...DOC, kind: "folder", id: "f1" }, visibility: { ...PRIVATE, expiresAt: null } });
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(document.querySelector("#expires-on")).toBeNull();
  });

  test("a document says which shared folder reaches it, and counts who that lets in", async () => {
    // Private on its own, public through a folder: the dialog must not claim
    // three people are the whole audience (SPEC §17).
    const REACH: InheritedReach[] = [
      { folderId: "eng", path: "Engineering", visibility: "public", expiresAt: null },
      { folderId: "old", path: "Archive", visibility: "unlisted", expiresAt: Date.now() - DAY },
    ];
    readAccess.mockResolvedValueOnce({ grants: [], reach: REACH });
    renderShare({ visibility: PRIVATE });
    expect(await screen.findByText(/anyone can read it through “Engineering”/i)).toBeTruthy();
    expect(screen.getByText(/“Archive” was shared by link until its date passed/i)).toBeTruthy();
    expect(screen.getByText(/1 person, and anyone$/)).toBeTruthy();
  });

  describe("the folder it is filed in, said as its first publish said it", () => {
    const ME = "owner@example.com";
    const sales = (overrides: Partial<FolderMeta>): FolderMeta =>
      ({ folderId: "sales", name: "Sales", parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;
    const line = () => document.querySelector("[data-readership]") as HTMLElement | null;

    test("a public folder: Public through Sales, with the globe, before the server has said anything, and the count says anyone", async () => {
      const folder = sales({ reach: [{ folderId: "sales", visibility: "public", expiresAt: null }] });
      renderShare({ visibility: PRIVATE, filed: readership(folder, ME) });
      // The same words the notice's button used, from the same function.
      expect(line()?.textContent).toContain(firstPublishNotice(folder, ME).label);
      expect(line()?.textContent).toBe(" Public through Sales: anyone can read it. Change that on the folder.");
      expect(line()?.querySelector("path")?.getAttribute("d")).toContain("M3 12h18");
      expect(screen.getByText(/1 person, and anyone$/)).toBeTruthy();
    });

    test("the server's line for the same folder is not said twice, but its end date is kept, and what has ended still shows", async () => {
      const folder = sales({ reach: [{ folderId: "sales", visibility: "public", expiresAt: FUTURE }] });
      readAccess.mockResolvedValueOnce({
        grants: [],
        reach: [
          { folderId: "sales", path: "Sales", visibility: "public", expiresAt: FUTURE },
          { folderId: "old", path: "Archive", visibility: "unlisted", expiresAt: Date.now() - DAY },
        ],
      });
      renderShare({ visibility: PRIVATE, filed: readership(folder, ME) });
      expect(await screen.findByText(/“Archive” was shared by link until its date passed/i)).toBeTruthy();
      expect(screen.queryByText(/anyone can read it through “Sales”/i)).toBeNull();
      expect(line()?.textContent).toMatch(/^ Public through Sales: anyone can read it \(sharing ends .+\)\. Change that on the folder\.$/);
    });

    test("a folder others are in: Shared through Sales, with the people mark", () => {
      const folder = sales({ members: [ME, "fin@example.com"] });
      renderShare({ visibility: PRIVATE, filed: readership(folder, ME) });
      expect(line()?.textContent).toBe(" Shared through Sales: the members of Sales can read it. Change that on the folder.");
      expect(line()?.getAttribute("data-readership")).toBe("shared");
    });

    test("a folder's link: Anyone with the link, through Sales", () => {
      const folder = sales({ reach: [{ folderId: "sales", visibility: "unlisted", expiresAt: null }] });
      renderShare({ visibility: PRIVATE, filed: readership(folder, ME) });
      expect(line()?.textContent).toBe(" Anyone with the link, through Sales: anyone with Sales's link can read it. Change that on the folder.");
      expect(screen.getByText(/1 person, and anyone with the link$/)).toBeTruthy();
    });

    test("filed nowhere, or alone: nothing to add, as the notice said Private", () => {
      renderShare({ visibility: PRIVATE, filed: readership(undefined, ME) });
      expect(line()).toBeNull();
      expect(screen.getByText("1 person has access")).toBeTruthy();
    });
  });

  test("changing the level sends open editing as it stands, and no date", async () => {
    // The server reads a missing open-editing flag as off, so it goes every
    // time; it keeps a date the body does not name (SPEC §2), so that does not.
    renderShare({ visibility: UNLISTED });
    fireEvent.click(screen.getByRole("radio", { name: /public/i }));
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(1));
    expect(setVisibility.mock.calls[0].slice(0, 3)).toEqual(["d1", "public", true]);
    expect(setVisibility.mock.calls[0][3]).toBeUndefined();
  });

  test("open editing rides along the same way", async () => {
    renderShare({ visibility: UNLISTED });
    fireEvent.click(screen.getByRole("checkbox", { name: /let anyone with an account edit/i }));
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(1));
    expect(setVisibility.mock.calls[0].slice(0, 3)).toEqual(["d1", "unlisted", false]);
    expect(setVisibility.mock.calls[0][3]).toBeUndefined();
  });

  test("a date that has passed does not stop the level changing", async () => {
    // The reported failure: the stored date went back with every change, the
    // server refused it as in the past, and nothing could be changed until the
    // date was cleared.
    renderShare({ visibility: { ...UNLISTED, expiresAt: Date.now() - DAY } });
    fireEvent.click(screen.getByRole("radio", { name: /public/i }));
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((screen.getByRole("radio", { name: /public/i }) as HTMLInputElement).checked).toBe(true));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("a folder's level changes the same way, without its date", async () => {
    renderShare({ target: { ...DOC, kind: "folder", id: "f1" }, visibility: { ...UNLISTED, publicEdit: false, linkToken: "ftok", expiresAt: Date.now() - DAY } });
    fireEvent.click(screen.getByRole("radio", { name: /public/i }));
    await waitFor(() => expect(setFolderVisibility).toHaveBeenCalledTimes(1));
    expect(setFolderVisibility.mock.calls[0].slice(0, 2)).toEqual(["f1", "public"]);
    expect(setFolderVisibility.mock.calls[0][2]).toBeUndefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("a date is sent as the end of that day, and clearing it sends null", async () => {
    renderShare({ visibility: UNLISTED });
    const date = document.querySelector("#expires-on") as HTMLInputElement;
    fireEvent.change(date, { target: { value: "2031-03-04" } });
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(1));
    expect(setVisibility).toHaveBeenLastCalledWith("d1", "unlisted", true, endOfDayMs("2031-03-04"));

    // Emptying the field by hand is one way to clear it — and a half-typed
    // date is not a date yet, so it must not be sent as one.
    fireEvent.change(date, { target: { value: "" } });
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(2));
    expect(setVisibility).toHaveBeenLastCalledWith("d1", "unlisted", true, null);

    // The button is the other.
    fireEvent.change(date, { target: { value: "2031-03-05" } });
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(3));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(4));
    expect(setVisibility).toHaveBeenLastCalledWith("d1", "unlisted", true, null);
  });

  test("a year being typed digit by digit is not sent until the date is in the future", async () => {
    // Chrome reports 0002-12-03 at the year's first digit; sent, the server refused it and the field lost the rest.
    renderShare({ visibility: UNLISTED });
    const date = document.querySelector("#expires-on") as HTMLInputElement;
    for (const value of ["0002-12-03", "0020-12-03", "0203-12-03"]) fireEvent.change(date, { target: { value } });
    expect(setVisibility).not.toHaveBeenCalled();
    fireEvent.change(date, { target: { value: "2031-12-03" } });
    await waitFor(() => expect(setVisibility).toHaveBeenCalledTimes(1));
    expect(setVisibility).toHaveBeenLastCalledWith("d1", "unlisted", true, endOfDayMs("2031-12-03"));
  });

  test("copies the link with its token, and says so", () => {
    renderShare({ visibility: UNLISTED });
    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    expect(writeText).toHaveBeenCalledWith(shareUrl("d1", UNLISTED));
    expect(writeText.mock.calls[0][0]).toContain("?k=tok");
    expect(screen.getByRole("status").textContent).toContain("Link copied");
  });

  test("copies the link on the address its owner gave it, and still sends changes for its id", async () => {
    renderShare({ target: { ...DOC, address: "acme-review" }, visibility: UNLISTED });
    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/d/acme-review?k=tok`);
    fireEvent.click(screen.getByRole("radio", { name: /Public/ }));
    await waitFor(() => expect(setVisibility).toHaveBeenCalled());
    expect(setVisibility.mock.calls[0][0]).toBe("d1");
  });

  test("a private document has no date to set, and nothing that only a link needs", () => {
    // A date makes it private (SPEC §17), and it is private already.
    renderShare({ visibility: PRIVATE });
    expect(document.querySelector("#expires-on")).toBeNull();
    // Open editing; its owner's switch for its editors' sharing is not about the link.
    expect(screen.queryByRole("checkbox", { name: /edit this/ })).toBeNull();
    expect(screen.queryByLabelText("Share link")).toBeNull();
    expect(screen.queryByText(/takes up to five minutes/i)).toBeNull();
  });

  test("a private document with a date left on it says so, and offers to clear it", () => {
    renderShare({ visibility: { ...PRIVATE, expiresAt: FUTURE } });
    expect(document.querySelector("#expires-on")).toBeTruthy();
    expect(screen.getByText(/it is private already, so this date does nothing useful/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  });

  test("a shared document's date says what it does, and who keeps it", () => {
    renderShare({ visibility: UNLISTED });
    expect(screen.getByText("Make private after")).toBeTruthy();
    expect(screen.getByText(/on this date it becomes private: its link stops working for good and open editing goes off\. the people you shared it with by name keep it/i)).toBeTruthy();
  });

  test("a date on a document a shared folder reaches says the folder still reaches it", async () => {
    // Private on its own is not private through a folder above (ADR 0019).
    readAccess.mockResolvedValueOnce({ grants: [], reach: [{ folderId: "eng", path: "Engineering", visibility: "public", expiresAt: null }] });
    renderShare({ visibility: UNLISTED });
    expect(await screen.findByText(/private still leaves it readable through “Engineering”/i)).toBeTruthy();
  });

  test("the count of people widens to whoever else the level lets in", async () => {
    // "3 people have access" is only the whole truth of a private document.
    const { unmount } = renderShare({ visibility: PRIVATE });
    expect(screen.getByText(/1 person has access/)).toBeTruthy();

    // And it follows a change made in the dialog, not only the state it opened with.
    fireEvent.click(screen.getByRole("radio", { name: /anyone with the link/i }));
    await waitFor(() =>
      expect(screen.getByText(/1 person, and anyone with the link/)).toBeTruthy(),
    );
    unmount();

    renderShare({ visibility: { ...PRIVATE, visibility: "public" } });
    expect(screen.getByText(/1 person, and anyone$/)).toBeTruthy();
  });
});

describe("the people, as before", () => {
  test("an address is granted on Enter, and the grant is counted", async () => {
    renderShare({ visibility: PRIVATE });
    const input = document.querySelector("#share-input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Reviewer@Example.com" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(setAccess).toHaveBeenCalledTimes(1));
    expect(setAccess).toHaveBeenCalledWith("d1", {
      add: [{ principal: "reviewer@example.com", role: "viewer" }],
    });
    expect(logEvent).toHaveBeenCalledWith({
      name: "share_grant",
      params: { role: "viewer", principal: "person" },
    });
  });

  test("all four roles are offered, and the hint says what the chosen one adds", () => {
    renderShare({ visibility: PRIVATE });
    const level = screen.getByRole("combobox", { name: "Access level" }) as HTMLSelectElement;
    expect([...level.options].map((o) => o.textContent)).toEqual([
      "Can read",
      "Can suggest",
      "Can edit",
      "Can approve",
    ]);
    const hint = document.getElementById(level.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toMatch(/^Can read:/);
    fireEvent.change(level, { target: { value: "approver" } });
    expect(hint?.textContent).toMatch(/^Can approve: .*accepts or rejects/);
  });

  test("a grant goes out with the role chosen for it", async () => {
    renderShare({ visibility: PRIVATE });
    fireEvent.change(screen.getByRole("combobox", { name: "Access level" }), {
      target: { value: "suggester" },
    });
    const input = document.querySelector("#share-input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "s@example.com" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() =>
      expect(setAccess).toHaveBeenCalledWith("d1", {
        add: [{ principal: "s@example.com", role: "suggester" }],
      }),
    );
  });

  test("everyone already granted is listed under their own role, highest first", () => {
    renderShare({
      visibility: PRIVATE,
      target: {
        ...DOC,
        viewers: ["v@example.com"],
        suggesters: ["s@example.com"],
        editors: ["e@example.com"],
        approvers: ["a@example.com"],
      },
    });
    const rows = screen.getAllByRole("combobox", { name: /^Access for / }) as HTMLSelectElement[];
    expect(rows.map((r) => [r.getAttribute("aria-label") ?? r.id, r.value])).toEqual([
      ["role-a@example.com", "approver"],
      ["role-e@example.com", "editor"],
      ["role-s@example.com", "suggester"],
      ["role-v@example.com", "viewer"],
    ]);
  });

  test("a record from before the new roles opens with nobody in them", () => {
    // `suggesters` and `approvers` are absent, as on every older record.
    renderShare({ visibility: PRIVATE, target: { ...DOC, viewers: ["v@example.com"] } });
    const rows = screen.getAllByRole("combobox", { name: /^Access for / }) as HTMLSelectElement[];
    expect(rows.map((r) => r.value)).toEqual(["viewer"]);
  });

  test("somebody who is not the owner is told who is, and offered nothing else", () => {
    renderShare({ isOwner: false, visibility: UNLISTED });
    expect(screen.getByText(/Only owner@example.com, its editors and its approvers can change who has access/)).toBeTruthy();
    expect(document.querySelector("#share-input")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    // The count stays the whole truth even for somebody who cannot change it.
    expect(screen.getByText(/1 person, and anyone with the link/)).toBeTruthy();
  });
});

describe("access that comes through a folder", () => {
  // Timestamps are never read by the dialog.
  const PLATFORM = {
    teamId: "platform",
    name: "Platform",
    slug: "platform",
    ownerEmail: "owner@example.com",
    admins: [],
    members: ["owner@example.com", "bo@example.com"],
  } as unknown as TeamMeta;
  const THROUGH: InheritedGrant[] = [
    { folderId: "reviews", path: "Engineering/Reviews", principal: "cy@example.com", role: "viewer" },
    { folderId: "eng", path: "Engineering", principal: "team:platform", role: "editor" },
  ];

  test("each inherited grant is listed after the direct ones, tagged with its folder, and cannot be changed here", async () => {
    readAccess.mockResolvedValueOnce({ grants: THROUGH, reach: [] });
    renderShare({ visibility: PRIVATE, teams: [PLATFORM], target: { ...DOC, viewers: ["ana@example.com"] } });

    const cy = (await screen.findByText("via Engineering/Reviews")).closest("li") as HTMLElement;
    expect(cy.textContent).toContain("cy@example.com");
    expect(cy.textContent).toContain("Can read");
    const team = screen.getByText("via Engineering").closest("li") as HTMLElement;
    expect(team.textContent).toContain("Platform");
    expect(team.textContent).toContain("Can edit");
    expect(readAccess).toHaveBeenCalledWith("d1");

    // Changed on the folder, so nothing here offers to change it.
    expect(screen.queryByRole("combobox", { name: "Access for cy@example.com" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove cy@example.com" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove Platform" })).toBeNull();

    // The direct grant is still the editable row, and it comes first.
    const ana = screen.getByRole("combobox", { name: "Access for ana@example.com" });
    expect(ana.compareDocumentPosition(cy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("somebody granted directly and through a folder is listed twice, so removing one is not mistaken for both", async () => {
    readAccess.mockResolvedValueOnce({
      grants: [{ folderId: "eng", path: "Engineering", principal: "cy@example.com", role: "editor" }],
      reach: [],
    });
    renderShare({ visibility: PRIVATE, target: { ...DOC, viewers: ["cy@example.com"] } });
    const inherited = (await screen.findByText("via Engineering")).closest("li") as HTMLElement;
    expect(inherited.textContent).toContain("cy@example.com");
    expect(screen.getByRole("combobox", { name: "Access for cy@example.com" })).toBeTruthy();
    expect(screen.getAllByText("cy@example.com")).toHaveLength(2);
  });

  test("a grant on a folder the owner cannot open says so rather than naming it", async () => {
    readAccess.mockResolvedValueOnce({
      grants: [{ folderId: "top", path: "…", principal: "dee@example.com", role: "viewer" }],
      reach: [],
    });
    renderShare({ visibility: PRIVATE });
    const row = (await screen.findByText("via a folder you cannot open")).closest("li") as HTMLElement;
    expect(row.textContent).toContain("dee@example.com");
  });

  test("a failed read leaves the direct grants working, and says what is missing", async () => {
    readAccess.mockRejectedValueOnce(new Error("offline"));
    renderShare({ visibility: PRIVATE, target: { ...DOC, viewers: ["ana@example.com"] } });
    expect(await screen.findByText(/could not load who has access through its folders/i)).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Access for ana@example.com" })).toBeTruthy();
  });

  test("a folder asks what the folders above it give, and a document does not", async () => {
    inheritedFolderAccess.mockResolvedValueOnce({
      grants: [{ folderId: "eng", path: "Engineering", principal: "ana@example.com", role: "viewer" }],
      reach: [],
    });
    renderShare({ target: { ...DOC, kind: "folder", id: "f1" } });
    expect(await screen.findByText("via Engineering")).toBeTruthy();
    expect(inheritedFolderAccess).toHaveBeenCalledWith("f1");
    expect(readAccess).not.toHaveBeenCalled();
  });

  test("somebody it is not shared with asks nothing: who has access is for its owner and its people", () => {
    renderShare({ isOwner: false, visibility: PRIVATE });
    expect(readAccess).not.toHaveBeenCalled();
    expect(inheritedFolderAccess).not.toHaveBeenCalled();
  });
});

describe("who reads it on GitHub", () => {
  const PRIVATE_REPO = { line: "acme/handbook on GitHub", who: "Private: only the people with access to it on GitHub can read it." };

  test("a synced document shows a row after the owner, and an unsynced one shows none (O2)", () => {
    const { unmount } = renderShare({ github: PRIVATE_REPO });
    const rows = Array.from(document.querySelectorAll(".share-list > li"));
    expect(rows[0].textContent).toContain("Owner");
    expect(rows[1].textContent).toBe("acme/handbook on GitHubPrivate: only the people with access to it on GitHub can read it.");
    unmount();
    renderShare();
    expect(document.querySelector("[data-github]")).toBeNull();
    expect(document.querySelectorAll(".share-list > li")).toHaveLength(1);
  });

  test("a marker whose root is unknown says GitHub alone", () => {
    renderShare({ github: { line: "GitHub", who: "Who can read it there is set on GitHub." } });
    expect(screen.getByText("GitHub")).toBeTruthy();
    expect(screen.getByText("Who can read it there is set on GitHub.")).toBeTruthy();
  });

  const FOLDER: ShareTarget = { ...DOC, kind: "folder", id: "hb", title: "Handbook" };
  const warning = "acme/handbook is public on GitHub, so Handbook has to stay public. Any other choice pauses its sync.";

  test("the visibility warning shows for the synced root a caller names, and nowhere else", () => {
    const { unmount } = renderShare({ target: FOLDER, visibility: PRIVATE, syncWarning: warning });
    expect(screen.getByText(warning)).toBeTruthy();
    unmount();
    renderShare({ target: FOLDER, visibility: PRIVATE });
    expect(document.querySelector("[data-sync-warning]")).toBeNull();
  });
});

describe("everyone it is shared with opens Share (SPEC §2, ADR 0055)", () => {
  const SHARED: ShareTarget = {
    ...DOC,
    viewers: ["vi@example.com"],
    editors: ["ed@example.com"],
    approvers: ["ap@example.com"],
    editorMembers: ["owner@example.com", "ed@example.com", "ap@example.com"],
    approverMembers: ["owner@example.com", "ap@example.com"],
    members: ["owner@example.com", "vi@example.com", "ed@example.com", "ap@example.com"],
  };
  const asMember = (me: string, props: Partial<Parameters<typeof SharePanel>[0]> = {}) =>
    renderShare({ isOwner: false, me, target: SHARED, visibility: UNLISTED, ...props });
  const option = (select: HTMLElement, label: string) =>
    [...(select as HTMLSelectElement).options].find((o) => o.textContent === label) as HTMLOptionElement;

  test("a reader sees who owns it and who has access, the link to copy, and nothing to change", async () => {
    asMember("vi@example.com");
    await waitFor(() => expect(readAccess).toHaveBeenCalledWith("d1"));
    expect(screen.getByText("Owner — cannot be removed").closest("li")?.textContent).toContain("owner@example.com");
    expect(screen.getByText("vi@example.com (you)")).toBeTruthy();
    expect(screen.getByText("ap@example.com").closest("li")?.textContent).toContain("Can approve");
    expect(screen.queryAllByRole("combobox", { name: /^Access for / })).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
    expect(document.querySelector("#share-input")).toBeNull();
    expect(screen.getByText(/Only owner@example.com, its editors and its approvers can change who has access/)).toBeTruthy();
    // Who can see it in general: one line, the link, and whose it is to change.
    expect(screen.queryByRole("radio")).toBeNull();
    expect((screen.getByLabelText("Share link") as HTMLInputElement).value).toBe(shareUrl("d1", UNLISTED));
    expect(screen.getByText("Only owner@example.com can change this.")).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /Editors and approvers can share it/ })).toBeNull();
  });

  test("an editor shares up to their own role, and leaves alone whoever can do more", async () => {
    asMember("ed@example.com");
    const level = screen.getByRole("combobox", { name: "Access level" }) as HTMLSelectElement;
    expect([...level.options].map((o) => o.value)).toEqual(["viewer", "suggester", "editor"]);
    expect(screen.getByText(/You can give access up to your own: can edit/)).toBeTruthy();

    const reader = screen.getByRole("combobox", { name: "Access for vi@example.com" });
    expect(option(reader, "Can approve").disabled).toBe(true);
    expect(option(reader, "Can edit").disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Remove vi@example.com" })).toBeTruthy();
    // An approver's row is theirs to keep: drawn, never offered.
    expect(screen.queryByRole("combobox", { name: "Access for ap@example.com" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove ap@example.com" })).toBeNull();
    // General access stays its owner's.
    expect(screen.queryByRole("radio")).toBeNull();

    fireEvent.change(document.querySelector("#share-input") as HTMLInputElement, { target: { value: "new@example.com" } });
    fireEvent.change(level, { target: { value: "editor" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith("d1", { add: [{ principal: "new@example.com", role: "editor" }] }));
  });

  test("with sharing kept to its owner, an editor reads the list and is told whose it is", async () => {
    asMember("ed@example.com", { target: { ...SHARED, reshare: false } });
    expect(document.querySelector("#share-input")).toBeNull();
    expect(screen.queryAllByRole("combobox", { name: /^Access for / })).toHaveLength(0);
    expect(screen.getByText("Only owner@example.com can change who has access.")).toBeTruthy();
  });

  test("what the server says somebody may do outranks what the record suggested", async () => {
    readAccess.mockResolvedValueOnce({ grants: [], reach: [], placements: [], reshare: false, may: { role: "editor", share: false, upTo: null, general: false } });
    asMember("ed@example.com");
    expect(document.querySelector("#share-input")).toBeTruthy();
    await waitFor(() => expect(document.querySelector("#share-input")).toBeNull());
    expect(screen.getByText("Only owner@example.com can change who has access.")).toBeTruthy();
  });

  test("its owner decides whether its editors and approvers share it, and says what off means", async () => {
    renderShare({ visibility: PRIVATE, me: "owner@example.com" });
    const box = screen.getByRole("checkbox", { name: /Editors and approvers can share it/ }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    await waitFor(() => expect(setReshare).toHaveBeenCalledWith("d1", false));
    await waitFor(() => expect(screen.getByText(/Only you change who has access/)).toBeTruthy());
  });

  test("the switch shows its owner's choice at once, holds still while it saves, and goes back if the save is refused", async () => {
    let refuse: (e: Error) => void = () => {};
    setReshare.mockImplementationOnce(() => new Promise((_, reject) => (refuse = reject)));
    renderShare({ visibility: PRIVATE, me: "owner@example.com" });
    const box = screen.getByRole("checkbox", { name: /Editors and approvers can share it/ }) as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(true);
    expect(screen.getByText(/Only you change who has access/)).toBeTruthy();
    refuse(new Error("You can't change that."));
    await waitFor(() => expect(box.checked).toBe(true));
    expect(box.disabled).toBe(false);
  });

  test("the folders other people filed it in are listed apart, with who added it and what their people get", async () => {
    readAccess.mockResolvedValueOnce({
      grants: [],
      reach: [],
      placements: [
        { folderId: "Fd", path: "Design", byUid: "u-bob", by: "bob@example.com", at: 1, role: "viewer", people: ["a@example.com", "b@example.com"], mine: false, canRemove: false },
        { folderId: "Fx", path: "…", byUid: "u-cy", by: "cy@example.com", at: 1, role: null, people: [], mine: false, canRemove: false },
      ],
    });
    renderShare({ visibility: PRIVATE, me: "owner@example.com", target: { ...DOC, viewers: ["folder:Fd"] } });
    const design = (await screen.findByText("Design")).closest("li") as HTMLElement;
    expect(design.textContent).toContain("Added by bob@example.com · 2 people");
    expect(screen.getByText("a folder you cannot open").closest("li")?.textContent).toContain("Listed only");
    // A folder's grant is never drawn as a person.
    expect(screen.queryByText("folder:Fd")).toBeNull();

    const role = screen.getByRole("combobox", { name: "Access for Design" });
    fireEvent.change(role, { target: { value: "none" } });
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith("d1", { remove: ["folder:Fd"] }));
  });

  describe("a listing that carries it to GitHub", () => {
    const placements: Placement[] = [
      { folderId: "Fd", path: "Handbook", byUid: "u-bob", by: "bob@example.com", at: 1, role: "viewer", people: ["a@example.com", "b@example.com"], mine: false, canRemove: true },
      { folderId: "Fe", path: "Design", byUid: "u-cy", by: "cy@example.com", at: 2, role: "viewer", people: ["a@example.com"], mine: false, canRemove: true },
    ];
    const github = { line: "acme/handbook on GitHub", who: "Private: only the people with access to it on GitHub can read it.", via: "Fd", repo: "acme/handbook" };
    const show = async () => {
      readAccess.mockResolvedValueOnce({ grants: [], reach: [], placements });
      renderShare({ visibility: PRIVATE, me: "owner@example.com", github, target: { ...DOC, viewers: ["folder:Fd", "folder:Fe"] } });
      return { handbook: (await screen.findByText("Handbook")).closest("li") as HTMLElement, design: screen.getByText("Design").closest("li") as HTMLElement };
    };

    test("says which listing sends it, and where", async () => {
      const { handbook, design } = await show();
      expect(handbook.textContent).toContain("Added by bob@example.com · 2 people · on GitHub: acme/handbook");
      expect(design.textContent).not.toContain("on GitHub");
    });

    test("says that removing it takes it off GitHub, and that its history stays, on that listing alone", async () => {
      const { handbook, design } = await show();
      expect(handbook.textContent).toContain("Removing it also removes it from acme/handbook on GitHub. GitHub's history keeps it.");
      expect(design.textContent).not.toContain("Removing it also removes it");
    });
  });

  test("removing somebody who still reads it through a team says so, and takes that away too in one click", async () => {
    const team = { teamId: "t1", name: "Platform", slug: "platform", ownerEmail: "owner@example.com", admins: [], members: ["owner@example.com", "ana@example.com"] } as unknown as TeamMeta;
    setAccess.mockResolvedValueOnce({ viewers: [], editors: ["team:t1"], members: ["owner@example.com", "ana@example.com"] });
    renderShare({ visibility: PRIVATE, me: "owner@example.com", teams: [team], target: { ...DOC, viewers: ["ana@example.com"], editors: ["team:t1"], members: ["owner@example.com", "ana@example.com"] } });
    fireEvent.click(screen.getByRole("button", { name: "Remove ana@example.com" }));
    const said = await screen.findByText(/ana@example.com can still read it through the team Platform/);
    fireEvent.click(within(said as HTMLElement).getByRole("button", { name: "Remove that too" }));
    await waitFor(() => expect(setAccess).toHaveBeenLastCalledWith("d1", { remove: ["team:t1"] }));
  });
});

// --- Teams from the dialog (SPEC §18) -------------------------------------------

describe("sharing with a team", () => {
  const DESIGN = { teamId: "t1", name: "Design", ownerEmail: "ana@example.com", admins: [], members: ["ana@example.com", "owner@example.com"] } as unknown as TeamMeta;
  const SAME_NAME = { teamId: "t2", name: "Design", ownerEmail: "bo@example.com", admins: [], members: ["bo@example.com", "owner@example.com"] } as unknown as TeamMeta;
  const box = () => screen.getByLabelText("Add a person or a team") as HTMLInputElement;
  const type = (value: string) => {
    fireEvent.change(box(), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
  };

  test("two teams with one name are asked about, never guessed", async () => {
    renderShare({ teams: [DESIGN, SAME_NAME] });
    type("Design");
    expect(setAccess).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("more than one team called “Design”");
    fireEvent.click(screen.getByRole("button", { name: "Design (ana@example.com)" }));
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith("d1", { add: [{ principal: "team:t1", role: "viewer" }] }));
  });

  test("what was typed stays when the server refuses it", async () => {
    setAccess.mockRejectedValueOnce(new Error("Try again in a moment."));
    renderShare();
    type("cy@example.com");
    await screen.findByText("Try again in a moment.");
    expect(box().value).toBe("cy@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(box().value).toBe(""));
  });

  test("a name no team has can be made into one: made, shared, then filled, so nobody is emailed twice", async () => {
    const calls: string[] = [];
    createTeam.mockImplementation(async (name) => (calls.push(`create ${name}`), { teamId: "t9", name }));
    updateTeamMembers.mockImplementation(async (id, change) => (calls.push(`fill ${id} ${change.add?.join(" ")}`), { members: [], admins: [], affected: 1 }));
    setAccess.mockImplementationOnce(async (_id, change) => {
      calls.push(`share ${change.add?.[0].principal} ${change.add?.[0].role}`);
      return { viewers: [], editors: ["team:t9"], members: ["owner@example.com"] };
    });
    renderShare({ me: "owner@example.com" });
    type("Launch crew");
    expect(setAccess).not.toHaveBeenCalled();
    // One way to make it, not two side by side.
    expect(screen.queryByRole("button", { name: "Share with a new team" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create the team “Launch crew”" }));
    expect((screen.getByLabelText("Team name") as HTMLInputElement).value).toBe("Launch crew");
    fireEvent.change(screen.getByLabelText("Access level"), { target: { value: "editor" } });
    fireEvent.change(screen.getByLabelText("People in it"), { target: { value: "cy@example.com dana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Create team with 2 people" }));
    await screen.findByLabelText("Add a person or a team");
    expect(calls).toEqual(["create Launch crew", "share team:t9 editor", "fill t9 cy@example.com dana@example.com"]);
    // It exists now, so nothing still says it doesn't, or offers to make it again.
    expect(screen.queryByText(/You’re not in a team called/)).toBeNull();
    // The grant answered while its maker was alone in the team; the count is of everybody.
    expect(screen.getByText("3 people have access")).toBeTruthy();
  });

  test("a refused grant stops before anybody is added, and trying again makes no second team", async () => {
    createTeam.mockImplementation(async (name) => ({ teamId: "t9", name }));
    setAccess.mockRejectedValueOnce(new Error("Try again in a moment."));
    renderShare();
    fireEvent.click(screen.getByRole("button", { name: "Share with a new team" }));
    fireEvent.change(screen.getByLabelText("Team name"), { target: { value: "Crew" } });
    fireEvent.change(screen.getByLabelText("People in it"), { target: { value: "cy@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create team/ }));
    await screen.findByText("Try again in a moment.");
    expect(updateTeamMembers).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Create team/ }));
    await waitFor(() => expect(updateTeamMembers).toHaveBeenCalledWith("t9", { add: ["cy@example.com"] }));
    expect(createTeam).toHaveBeenCalledTimes(1);
  });
});
