// SPDX-License-Identifier: Apache-2.0
// Folder design… sets or clears a Documents folder's design, then offers to restyle what is in it, naming what it skips and why, one restyle at a time (SPEC §25).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DocMeta, FolderMeta } from "../types";
import { FolderDesignDialog } from "./FolderDesignDialog";
import { ToastProvider } from "./Toast";

const ME = "me@example.com";
const folder = (over: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...over }) as FolderMeta;
const doc = (docId: string, over: Partial<DocMeta> = {}): DocMeta =>
  ({ docId, title: docId.toUpperCase(), ownerEmail: ME, folderId: "clients", currentVersion: "v2", trusted: false, ...over }) as DocMeta;

const CLIENTS = folder({ folderId: "clients", name: "Clients" });
const NORTH = folder({ folderId: "north", name: "North", parentId: "clients", ancestors: ["clients"], depth: 1 });
const OTHER = folder({ folderId: "other", name: "Other" });
const FOLDERS = [CLIENTS, NORTH, OTHER];
const DESIGNED = folder({ ...CLIENTS, design: { id: "acme", title: "Acme" } });

const DOCS = [
  doc("plan"), // wears another design
  doc("memo", { folderId: "north" }), // in a subfolder, wears an older Acme
  doc("note"), // wears the latest Acme already
  doc("deck", { trusted: true }), // runs scripts
  doc("held"), // its review is open
  doc("theirs", { ownerEmail: "dana@example.com" }), // not this person's to edit
  doc("copy", { unpublished: { template: "cv" } }), // a template's copy, not published
  doc("away", { folderId: "other" }), // in another folder
];

const BINDINGS: Record<string, unknown> = {
  plan: { docId: "plan", design: { id: "plain", version: "v1", title: "Plain", available: true } },
  memo: { docId: "memo", design: { id: "acme", version: "v3", title: "Acme", available: true, current: "v4", outOfDate: true } },
  note: { docId: "note", design: { id: "acme", version: "v4", title: "Acme", available: true, current: "v4", outOfDate: false } },
  deck: { docId: "deck" },
  held: { docId: "held" },
};

let posted: Array<Record<string, unknown>> = [];
/** Documents whose page sets its own styles: their restyle is refused with its reason, in words of the server's that may change. */
let selfStyled = new Set<string>();

beforeEach(() => {
  posted = [];
  selfStyled = new Set();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/template?")) {
        return new Response(JSON.stringify({ yours: [{ id: "acme", title: "Acme", kind: "design" }], shared: [], usedBefore: [], builtIn: [{ id: "plain", title: "Plain", kind: "design" }] }), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      if (body.op === "folder") return new Response(JSON.stringify({ folderId: body.folderId, design: body.design ? { id: body.design, title: "Acme" } : null }), { status: 200 });
      if (body.op === "binding") return new Response(JSON.stringify(BINDINGS[String(body.docId)]), { status: 200 });
      if (body.op === "restyle") {
        if (selfStyled.has(String(body.docId))) return new Response(JSON.stringify({ error: "words that may change", reason: "self-styled" }), { status: 409 });
        if (body.docId === "held") return new Response(JSON.stringify({ error: "restyling waits for the review", unresolvedCount: 3, pendingSuggestions: 0 }), { status: 409 });
        return new Response(JSON.stringify({ docId: body.docId, versionId: "v3", deduped: false }), { status: 200 });
      }
      return new Response("{}", { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function mount(target: FolderMeta = CLIENTS, folders: FolderMeta[] = FOLDERS) {
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <FolderDesignDialog folder={target} folders={folders} docs={DOCS} me={ME} onClose={onClose} />
    </ToastProvider>,
  );
  return { onClose };
}
const settle = () => act(async () => {});
const now = () => screen.getByTestId("design-now").textContent;
const rows = (list: Element) => Array.from(list.querySelectorAll("li")).map((li) => li.textContent);

/** Where the picker looks, by the name on its side. */
const look = (name: string) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button").find((b) => b.querySelector(".design-source-name")?.textContent === name)!);

describe("Folder design…", () => {
  it("sets the folder's design, then offers the restyle of what is already there", async () => {
    mount();
    await settle();
    expect(now()).toBe("No design");
    expect(screen.queryByRole("button", { name: "Restyle the documents in it" })).toBeNull();
    look("Everything");
    fireEvent.click(screen.getByRole("option", { name: "Acme" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(posted).toEqual([{ op: "folder", folderId: "clients", design: "acme" }]);
    expect(now()).toBe("Acme");
    expect(screen.getByText("Saved. Documents published into it from now on wear Acme. Restyle the ones already there?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Restyle the documents in it" })).toBeTruthy();
  });

  it("clears its own design, and then wears its parent's", async () => {
    const own = folder({ ...NORTH, design: { id: "acme", title: "Acme" } });
    mount(own, [folder({ ...CLIENTS, design: { id: "plain", title: "Plain" } }), own]);
    await settle();
    expect(now()).toBe("Acme");
    fireEvent.click(screen.getByRole("option", { name: "No design of its own" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(posted).toEqual([{ op: "folder", folderId: "north", design: null }]);
    expect(now()).toBe("Plain, from “Clients”");
  });

  it("lists what a restyle would change, subfolders too, ticks none that run scripts, and names what it leaves and why", async () => {
    mount(DESIGNED, [DESIGNED, NORTH, OTHER]);
    await settle();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restyle the documents in it" })));
    // Asked only for what this person may restyle: never another's, never a copy not published, never another folder's.
    expect(posted.filter((b) => b.op === "binding").map((b) => b.docId).sort()).toEqual(["deck", "held", "memo", "note", "plan"]);
    const list = document.querySelector(".restyle-list")!;
    expect(rows(list)).toEqual([
      "PLANPlain",
      "MEMOAcme v3, an older version",
      "DECKNo design · runs scripts, which stop until someone trusts it again",
      "HELDNo design",
    ]);
    const ticked = Array.from(list.querySelectorAll("input")).map((i) => (i as HTMLInputElement).checked);
    expect(ticked).toEqual([true, true, false, true]);
    expect(screen.getByText(/1 already wears the latest Acme\./)).toBeTruthy();
    const left = document.querySelectorAll(".restyle-list")[1];
    expect(rows(left)).toEqual(["THEIRSyou can't edit it", "COPYit isn't published yet"]);
    expect(screen.getByRole("button", { name: "Restyle 3 documents" })).toBeTruthy();
  });

  it("restyles them one at a time against each one's version, and ends with what it did and what it skipped", async () => {
    mount(DESIGNED, [DESIGNED, NORTH, OTHER]);
    await settle();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restyle the documents in it" })));
    // Ticked, a document that runs scripts goes too.
    fireEvent.click(within(document.querySelector(".restyle-list")!).getByLabelText("DECK"));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restyle 4 documents" })));
    expect(posted.filter((b) => b.op === "restyle")).toEqual([
      { op: "restyle", docId: "plan", baseVersion: "v2", design: "acme" },
      { op: "restyle", docId: "memo", baseVersion: "v2", design: "acme" },
      { op: "restyle", docId: "deck", baseVersion: "v2", design: "acme" },
      { op: "restyle", docId: "held", baseVersion: "v2", design: "acme" },
    ]);
    expect(screen.getByText("Restyled 3 documents. Skipped 3:")).toBeTruthy();
    expect(rows(document.querySelector(".restyle-list")!)).toEqual([
      "THEIRSyou can't edit it",
      "COPYit isn't published yet",
      "HELDafter the review: 3 open threads",
    ]);
  });

  it("says a document that sets its own styles was skipped for that, by the refusal's reason, not its words", async () => {
    selfStyled = new Set(["deck"]);
    mount(DESIGNED, [DESIGNED, NORTH, OTHER]);
    await settle();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restyle the documents in it" })));
    fireEvent.click(within(document.querySelector(".restyle-list")!).getByLabelText("DECK"));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restyle 4 documents" })));
    expect(rows(document.querySelector(".restyle-list")!)).toContain("DECKit sets its own styles");
  });

  it("chooses with the one picker: its own design selected and marked, and none of its own last, saying what that means", async () => {
    mount(DESIGNED, [DESIGNED, NORTH, OTHER]);
    await settle();
    const list = screen.getByRole("listbox", { name: "Design" });
    expect(Array.from(list.querySelectorAll(".design-group-title")).map((h) => h.textContent)).toEqual(["Suggested"]);
    const acme = screen.getByRole("option", { name: "Acme" });
    expect(acme.getAttribute("aria-selected")).toBe("true");
    expect(Array.from(acme.querySelectorAll(".chip")).map((c) => c.textContent)).toEqual(["Current", "This folder's"]);
    expect(within(list).getAllByRole("option").map((o) => o.getAttribute("aria-label"))).toEqual(["Acme", "No design of its own"]);
    expect(screen.getByRole("option", { name: "No design of its own" }).textContent).toContain("Documents published into it wear no design");
    // Ctrl or ⌘ + Enter saves, as the primary button does.
    look("Everything");
    fireEvent.click(screen.getByRole("option", { name: "Plain" }));
    await act(async () => fireEvent.keyDown(screen.getByRole("option", { name: "Plain" }), { key: "Enter", metaKey: true }));
    expect(posted).toEqual([{ op: "folder", folderId: "clients", design: "plain" }]);
  });

  it("offers no restyle where the folder wears no design", async () => {
    mount();
    await settle();
    expect(screen.queryByRole("button", { name: "Restyle the documents in it" })).toBeNull();
    expect(screen.queryByRole("option", { name: "No design of its own" })).toBeNull();
  });
});
