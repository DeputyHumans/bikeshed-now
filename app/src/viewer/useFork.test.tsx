// SPDX-License-Identifier: Apache-2.0
// Forking from the viewer: asked for by name and place first, across a sign-in too, and made once (SPEC §21).

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FolderMeta } from "../types";

const { forkDoc } = vi.hoisted(() => ({ forkDoc: vi.fn() }));
vi.mock("../forks", () => ({ forkDoc, getLineage: vi.fn() }));
vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
// Every address the dialog asks about is free; its checks have tests of their own (ForkDialog.test.tsx).
vi.mock("../address", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../address")>()),
  checkAddress: vi.fn(async () => ({ status: "available" })),
}));

import { ForkDialog } from "../components/ForkDialog";
import { useFork } from "./useFork";

type Props = Parameters<typeof useFork>[1];

const PLANS = {
  folderId: "plans", name: "Plans", parentId: null, ancestors: [], depth: 0,
  ownerEmail: "me@example.com", members: ["me@example.com"], viewers: [], editors: [],
} as unknown as FolderMeta;

/** The viewer's wiring: Fork opens the dialog, and the dialog's Fork confirms. */
function Harness(props: Props) {
  const { fork, forking, asking, cancel, confirm } = useFork("q3-plan", props);
  const { pathname, search } = useLocation();
  return (
    <>
      <button type="button" onClick={fork} disabled={forking}>
        Fork it
      </button>
      {/* Two confirmations in one tick, before any re-render can disable
          anything: what a double press and Enter can do together. */}
      <button
        type="button"
        onClick={() => {
          void confirm({ title: "Twice", folderId: null }).catch(() => {});
          void confirm({ title: "Twice", folderId: null }).catch(() => {});
        }}
      >
        Confirm twice
      </button>
      {asking ? <ForkDialog title="Q3 plan" kind="document" folders={[PLANS]} onFork={confirm} onClose={cancel} /> : null}
      <p data-testid="where">{`${pathname}${search}`}</p>
    </>
  );
}

function tree(props: Props) {
  return (
    <Routes>
      <Route path="*" element={<Harness {...props} />} />
    </Routes>
  );
}

/**
 * ONE router for the whole sequence, re-rendered with each new reader state.
 * A fresh mount per state would never exercise "signed out, then signed in, on
 * the same page", which is the only order a real reader produces.
 */
function mount(path: string, props: Props) {
  let rerender!: (ui: React.ReactElement) => void;
  act(() => {
    ({ rerender } = render(<MemoryRouter initialEntries={[path]}>{tree(props)}</MemoryRouter>));
  });
  return (next: Props) =>
    act(() => rerender(<MemoryRouter initialEntries={[path]}>{tree(next)}</MemoryRouter>));
}

const where = () => screen.getByTestId("where").textContent;
const dialog = () => screen.queryByRole("dialog");
const titleField = () => within(screen.getByRole("dialog")).getByLabelText("Title") as HTMLInputElement;
const confirmButton = () => within(screen.getByRole("dialog")).getByRole("button", { name: "Fork" }) as HTMLButtonElement;
/** Fork, once the dialog has checked the address and found it free. */
const checked = () => waitFor(() => expect(confirmButton().disabled).toBe(false));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const MADE = { docId: "my-plan-x7k2p9", versionId: "v1", title: "My plan" };

beforeEach(() => {
  forkDoc.mockReset();
});

describe("forking from the viewer", () => {
  it("asks first, then forks the version on screen with the title and folder chosen, once, and opens the fork", async () => {
    const reply = deferred<typeof MADE>();
    forkDoc.mockReturnValue(reply.promise);
    mount("/d/q3-plan/v2", { versionId: "v2", linkKey: "", uid: "u1", resolvedFor: "u1" });

    fireEvent.click(screen.getByRole("button", { name: "Fork it" }));
    expect(forkDoc).not.toHaveBeenCalled();
    expect(dialog()?.getAttribute("aria-label")).toBe("Fork “Q3 plan”");
    expect(titleField().value).toBe("Q3 plan (fork)");

    fireEvent.change(titleField(), { target: { value: "  My plan " } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Put in/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("option", { name: "Plans" }));
    await checked();
    await act(async () => {
      fireEvent.click(confirmButton());
      fireEvent.click(confirmButton());
    });

    expect(forkDoc).toHaveBeenCalledTimes(1);
    expect(forkDoc).toHaveBeenCalledWith("q3-plan", { versionId: "v2", title: "My plan", folderId: "plans", address: "my-plan" });

    await act(async () => reply.resolve(MADE));
    expect(where()).toBe("/d/my-plan-x7k2p9");
    expect(dialog()).toBeNull();
  });

  it("forks once when confirmed twice before the page can react", () => {
    forkDoc.mockReturnValue(new Promise(() => {}));
    mount("/d/q3-plan", { linkKey: "", uid: "u1", resolvedFor: "u1" });
    fireEvent.click(screen.getByRole("button", { name: "Confirm twice" }));
    expect(forkDoc).toHaveBeenCalledTimes(1);
  });

  it("forks nothing when the dialog is cancelled", () => {
    mount("/d/q3-plan", { linkKey: "", uid: "u1", resolvedFor: "u1" });
    fireEvent.click(screen.getByRole("button", { name: "Fork it" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(dialog()).toBeNull();
    expect(forkDoc).not.toHaveBeenCalled();
  });

  it("sends a signed-out reader to sign in, carrying the fork and the key with them", () => {
    mount("/d/q3-plan/v2?k=KEY", { versionId: "v2", linkKey: "KEY", uid: null, resolvedFor: "" });

    fireEvent.click(screen.getByRole("button", { name: "Fork it" }));

    expect(forkDoc).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
    expect(where()).toBe(`/signup?next=${encodeURIComponent("/d/q3-plan/v2?k=KEY&fork=1")}`);
  });

  it("opens the dialog on return, only once the reader is resolved as their account, and forks when asked to", async () => {
    const reply = deferred<typeof MADE>();
    forkDoc.mockReturnValue(reply.promise);
    const path = "/d/q3-plan/v2?k=KEY&fork=1";
    const base = { versionId: "v2", linkKey: "KEY" };

    // Back from sign-in, auth still settling: nothing yet.
    const update = mount(path, { ...base, uid: null, resolvedFor: "" });
    expect(dialog()).toBeNull();

    // Signed in, but the document is still the anonymous answer. On an
    // unlisted document the grant is recorded by resolving as the account, and
    // the server checks the grant, so the fork would be refused from here.
    update({ ...base, uid: "u1", resolvedFor: "" });
    expect(dialog()).toBeNull();

    update({ ...base, uid: "u1", resolvedFor: "u1" });
    // The dialog, not the fork: the reader names it and chooses where it goes.
    expect(titleField().value).toBe("Q3 plan (fork)");
    expect(forkDoc).not.toHaveBeenCalled();
    // The intent is gone at once, so a reload does not ask again.
    expect(where()).toBe("/d/q3-plan/v2?k=KEY");

    await checked();
    await act(async () => fireEvent.click(confirmButton()));
    expect(forkDoc).toHaveBeenCalledTimes(1);
    expect(forkDoc).toHaveBeenCalledWith("q3-plan", { versionId: "v2", linkKey: "KEY", title: "Q3 plan (fork)", folderId: null, address: "q3-plan-fork" });

    await act(async () => reply.resolve(MADE));
    expect(where()).toBe("/d/my-plan-x7k2p9");
  });

  it("does not ask again once the dialog that came back with the reader is closed", () => {
    const update = mount("/d/q3-plan?fork=1", { linkKey: "", uid: "u1", resolvedFor: "u1" });
    expect(dialog()).not.toBeNull();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    update({ linkKey: "", uid: "u1", resolvedFor: "u1" });
    expect(dialog()).toBeNull();
    expect(forkDoc).not.toHaveBeenCalled();
  });

  it("says in the dialog when the fork is refused, in the server's words, and lets the reader try again", async () => {
    forkDoc.mockRejectedValueOnce(new Error("the source has no version v9"));
    mount("/d/q3-plan/v9", { versionId: "v9", linkKey: "", uid: "u1", resolvedFor: "u1" });

    fireEvent.click(screen.getByRole("button", { name: "Fork it" }));
    await checked();
    await act(async () => fireEvent.click(confirmButton()));

    expect(within(screen.getByRole("dialog")).getByRole("alert").textContent).toBe("the source has no version v9");
    expect(confirmButton().disabled).toBe(false);
    forkDoc.mockReturnValue(new Promise(() => {}));
    await act(async () => fireEvent.click(confirmButton()));
    expect(forkDoc).toHaveBeenCalledTimes(2);
  });
});
