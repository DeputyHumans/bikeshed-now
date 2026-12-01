// SPDX-License-Identifier: Apache-2.0
// Put in can make the folder it puts things in: inside the one chosen or at the root, chosen at once, refused in the server's words (SPEC §13).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FolderPicker, withMade, type MadeFolder } from "./FolderPicker";
import { Modal } from "./Modal";
import type { FolderMeta } from "../types";

const ME = "me@example.com";
const folder = (overrides: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;

const CLIENTS = folder({ folderId: "clients", name: "Clients", members: [ME, "fin@example.com"], reach: [{ folderId: "clients", visibility: "unlisted", expiresAt: null }] });
const FOLDERS = [folder({ folderId: "career", name: "Career" }), CLIENTS];

let posted: Array<{ url: string; body: Record<string, unknown> }> = [];
/** What `POST /folder` answers. */
let answer: (body: Record<string, unknown>) => Response;

beforeEach(() => {
  posted = [];
  answer = (body) => new Response(JSON.stringify({ folderId: "new-1", name: body.name }), { status: 200 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push({ url, body });
      return answer(body);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

/** A caller as the Use panel is one: it keeps what was made, and names the folder chosen, before the list holds it. */
function Caller({ start = null, folders = FOLDERS, onChange }: { start?: string | null; folders?: FolderMeta[]; onChange?: (id: string | null, made?: MadeFolder) => void }) {
  const [value, setValue] = useState<string | null>(start);
  const [made, setMade] = useState<MadeFolder[]>([]);
  const known = withMade(folders, made, "document", ME);
  return (
    <>
      <output data-testid="chosen">{value === null ? "Documents" : (known.find((f) => f.folderId === value)?.name ?? "?")}</output>
      <FolderPicker
        space="document"
        folders={known}
        value={value}
        label="Put in"
        allowCreate
        onChange={(next, created) => {
          if (created) setMade((list) => [...list, created]);
          setValue(next);
          onChange?.(next, created);
        }}
      />
    </>
  );
}

const options = () => within(screen.getByRole("listbox", { name: "Put in" })).getAllByRole("option");
const settle = () => act(async () => {});

async function make(name: string) {
  fireEvent.click(screen.getByRole("button", { name: "New folder" }));
  const field = screen.getByRole("textbox", { name: "New folder name" });
  fireEvent.change(field, { target: { value: name } });
  // Enter, as the row promises: it makes the folder.
  await act(async () => fireEvent.keyDown(field, { key: "Enter" }));
}

describe("New folder in the folder picker", () => {
  it("is offered only where it is asked for", () => {
    render(<FolderPicker space="document" folders={FOLDERS} value={null} onChange={() => {}} label="Put in" />);
    expect(screen.queryByRole("button", { name: "New folder" })).toBeNull();
  });

  it("makes one at the space's root when nothing is chosen, naming the space, and chooses it", async () => {
    const onChange = vi.fn();
    render(<Caller onChange={onChange} />);
    await make("  Invoices 2026 ");
    expect(posted).toEqual([{ url: "/folder", body: { name: "Invoices 2026", parentId: null, space: "documents" } }]);
    expect(onChange).toHaveBeenCalledWith("new-1", { folderId: "new-1", name: "Invoices 2026", parentId: null });
    expect(screen.getByTestId("chosen").textContent).toBe("Invoices 2026");
  });

  it("makes one inside the folder chosen, which says nothing of the space", async () => {
    render(<Caller start="clients" />);
    await make("Acme");
    expect(posted[0].body).toEqual({ name: "Acme", parentId: "clients" });
    // Drawn under its parent, chosen, before the list holds it.
    expect(options().map((o) => o.textContent)).toEqual(["Documents (no folder)", "Career", "Clients", "Acme"]);
    const acme = options()[3];
    expect(acme.getAttribute("aria-selected")).toBe("true");
    expect(acme.style.getPropertyValue("--folder-depth")).toBe("1");
  });

  it("keeps the folder chosen, by the name it was made with, until the subscription delivers it, and then shows it once", async () => {
    const { rerender } = render(<Caller start="clients" />);
    await make("Acme");
    expect(screen.getByTestId("chosen").textContent).toBe("Acme");
    // The subscription delivers it, as the server stored it.
    const real = folder({ folderId: "new-1", name: "Acme", parentId: "clients", ancestors: ["clients"], depth: 1, members: CLIENTS.members });
    rerender(<Caller start="clients" folders={[...FOLDERS, real]} />);
    expect(screen.getByTestId("chosen").textContent).toBe("Acme");
    expect(options().filter((o) => o.textContent === "Acme")).toHaveLength(1);
  });

  it("says a refusal under the name, in the server's words, and chooses nothing", async () => {
    answer = () => new Response(JSON.stringify({ error: "a folder name can be at most 120 characters" }), { status: 400 });
    const onChange = vi.fn();
    render(<Caller onChange={onChange} />);
    await make("x".repeat(130));
    expect(screen.getByRole("alert").textContent).toBe("A folder name can be at most 120 characters.");
    expect(screen.getByRole("textbox", { name: "New folder name" }).getAttribute("aria-invalid")).toBe("true");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("chosen").textContent).toBe("Documents");
  });

  it("comes next after the last folder in the Tab order, and Escape puts it back without closing the dialog", async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Use" onClose={onClose}>
        <Caller />
      </Modal>,
    );
    const row = screen.getByRole("button", { name: "New folder" });
    const last = options()[options().length - 1];
    expect(last.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(row.tabIndex).toBe(0);
    fireEvent.click(row);
    const field = screen.getByRole("textbox", { name: "New folder name" });
    fireEvent.keyDown(field, { key: "Escape" });
    await settle();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: "New folder name" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "New folder" }));
    expect(posted).toEqual([]);
  });
});

describe("withMade", () => {
  it("draws a folder made inside another as the parent passes things down, and one at the root as its maker's alone", () => {
    const made = withMade(FOLDERS, [{ folderId: "a", name: "Acme", parentId: "clients" }, { folderId: "b", name: "Mine", parentId: null }], "document", ME);
    const acme = made.find((f) => f.folderId === "a")!;
    expect({ ancestors: acme.ancestors, depth: acme.depth, members: acme.members, reach: acme.reach, design: acme.design }).toEqual({
      ancestors: ["clients"],
      depth: 1,
      members: CLIENTS.members,
      reach: CLIENTS.reach,
      design: null,
    });
    const mine = made.find((f) => f.folderId === "b")!;
    expect({ parentId: mine.parentId, members: mine.members, kind: mine.kind, reach: mine.reach }).toEqual({ parentId: null, members: [ME], kind: undefined, reach: undefined });
  });
});
