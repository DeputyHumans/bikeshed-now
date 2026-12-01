// SPDX-License-Identifier: Apache-2.0
// The first publish says who can read it, and its status opens Share (SPEC §17, §26).

import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ToastProvider } from "../components/Toast";
import type { FolderMeta } from "../types";
import { useFirstPublishNotice } from "./firstPublish";

const ME = "me@example.com";
const folder = (overrides: Partial<FolderMeta>): FolderMeta =>
  ({ folderId: "sales", name: "Sales", parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;

function announce(filed: FolderMeta | undefined) {
  const openShare = vi.fn();
  let say!: () => void;
  function Probe() {
    say = useFirstPublishNotice(filed, ME, openShare);
    return null;
  }
  render(
    <ToastProvider>
      <Probe />
    </ToastProvider>,
  );
  act(() => say());
  return { openShare, notice: () => document.querySelector(".toast") as HTMLElement };
}

describe("the notice after a first publish", () => {
  it("says only you, with Private behind a lock, for a copy filed nowhere, and Private opens Share", () => {
    const { openShare, notice } = announce(undefined);
    expect(notice().querySelector("span")?.textContent).toBe("Published. Only you can read it.");
    const status = screen.getByRole("button", { name: "Private" });
    // Share's own lock: the path of `Icon name="lock"`.
    expect(status.querySelector("path")?.getAttribute("d")).toBe("M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4");
    act(() => status.click());
    expect(openShare).toHaveBeenCalledOnce();
  });

  it("names the folder whose members can read it", () => {
    const { openShare, notice } = announce(folder({ members: [ME, "fin@example.com"] }));
    expect(notice().querySelector("span")?.textContent).toBe("Published. The members of Sales can read it.");
    act(() => screen.getByRole("button", { name: "Shared through Sales" }).click());
    expect(openShare).toHaveBeenCalledOnce();
  });

  it("says anyone, Public through the folder, when the folder is public", () => {
    const { notice } = announce(folder({ reach: [{ folderId: "sales", visibility: "public", expiresAt: null }] }));
    expect(notice().querySelector("span")?.textContent).toBe("Published. Anyone can read it.");
    expect(screen.getByRole("button", { name: "Public through Sales" })).toBeTruthy();
  });

  it("says anyone with the folder's link when its link reaches it", () => {
    const { notice } = announce(folder({ reach: [{ folderId: "sales", visibility: "unlisted", expiresAt: null }] }));
    expect(notice().querySelector("span")?.textContent).toBe("Published. Anyone with Sales's link can read it.");
    expect(screen.getByRole("button", { name: "Anyone with the link, through Sales" })).toBeTruthy();
  });

  it("no longer offers a wider level as if it were the next step", () => {
    announce(undefined);
    expect(screen.queryByRole("button", { name: "Anyone with the link…" })).toBeNull();
    expect(screen.queryByText(/can read it now/)).toBeNull();
  });
});
