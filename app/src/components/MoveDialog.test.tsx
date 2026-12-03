// SPDX-License-Identifier: Apache-2.0
// What Move says about GitHub, following the folder chosen (SPEC §13, §27).

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FolderMeta } from "../types";

vi.mock("../folders", () => ({ moveItem: vi.fn(async () => ({})) }));
vi.mock("./Toast", () => ({ useToast: () => ({ show: vi.fn(), error: vi.fn() }) }));
// The picker is not under test: a button per folder stands in for it.
vi.mock("./FolderPicker", () => ({
  FolderPicker: ({ folders, onChange }: { folders: FolderMeta[]; onChange: (id: string | null) => void }) => (
    <div>
      <button onClick={() => onChange(null)}>pick:none</button>
      {folders.map((f) => (
        <button key={f.folderId} onClick={() => onChange(f.folderId)}>{`pick:${f.folderId}`}</button>
      ))}
    </div>
  ),
}));

import { MoveDialog } from "./MoveDialog";

const f = (folderId: string, name: string, sync?: object) => ({ folderId, name, sync }) as unknown as FolderMeta;
const folders = [
  f("hb", "Handbook", { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", visibility: "private" }),
  f("plans", "Plans", { root: "hb", conn: "c1" }),
  f("ot", "Other", { root: "ot", conn: "c2", isRoot: true, state: "connected", repo: "acme/other", visibility: "public" }),
  f("free", "Free"),
  f("free2", "Free two"),
];

function open(currentFolderId: string | null) {
  render(<MoveDialog kind="doc" id="d" title="Memo" currentFolderId={currentFolderId} space="document" folders={folders} onClose={() => {}} onMoved={() => {}} />);
}
const hints = () => Array.from(document.querySelectorAll("[data-github-move]")).map((e) => e.textContent);
const pick = (id: string) => fireEvent.click(screen.getByText(`pick:${id}`));

describe("the Move dialog and GitHub", () => {
  it("says nothing more between two folders that are not synced (O2)", () => {
    open("free");
    pick("free2");
    expect(hints()).toEqual([]);
    expect(screen.getByText(/Moving changes who can see this/)).toBeTruthy();
  });

  it("says into, out of and within as the target changes", () => {
    open("free");
    pick("plans");
    expect(hints()).toEqual(["Moving it into Plans sends it to acme/handbook on GitHub. Private: only the people with access to it on GitHub can read it."]);
    pick("free2");
    expect(hints()).toEqual([]);
    cleanupAndOpen("plans");
    pick("free");
    expect(hints()).toEqual(["Moving it out of Plans removes it from acme/handbook on GitHub. Its history there stays."]);
    pick("hb");
    expect(hints()).toEqual(["It moves on GitHub too."]);
    pick("ot");
    expect(hints()).toEqual([
      "Moving it out of Plans removes it from acme/handbook on GitHub. Its history there stays.",
      "Moving it into Other sends it to acme/other on GitHub. Public: anyone can read it.",
    ]);
    pick("plans");
    expect(hints()).toEqual([]);
  });
});

function cleanupAndOpen(current: string | null) {
  document.body.innerHTML = "";
  open(current);
}
