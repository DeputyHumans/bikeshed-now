// SPDX-License-Identifier: Apache-2.0
// An address becomes a docId before the viewer mounts: the record by id first, then a member's own documents, then /unlock; the bar moves to the address it has now, counted once (SPEC §2, §4, §15, ADR 0048).

import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, PublicDoc } from "../types";
import type { Arrival } from "./useDocument";

// Every read the route makes is stubbed here, never through the environment:
// Vitest loads app/.env.local, and ambient config must not decide a test.
const state = vi.hoisted(() => ({
  auth: { gate: "ready", user: { uid: "u-me" } as { uid: string } | null, emailLower: "me@example.com", movingTo: null },
  /** How `docs/{value}` answers: a record, or refused. */
  record: {} as Record<string, unknown>,
  /** Listeners on records the route holds open right now. */
  open: 0,
  mounts: [] as { docId: string; openWhenMounted: number; arrival?: Arrival }[],
  viewed: [] as string[],
}));
const firestore = vi.hoisted(() => ({
  watchDoc: vi.fn(),
  findMyDocByAddress: vi.fn(),
  getPublicDoc: vi.fn(),
}));
const visibility = vi.hoisted(() => ({ unlockDoc: vi.fn() }));

vi.mock("../auth", () => ({ useAuth: () => state.auth }));
vi.mock("../firestore", () => firestore);
vi.mock("../visibility", () => visibility);
vi.mock("../accountPreferences", () => ({ useAccountPreferences: () => true }));
vi.mock("../analytics", () => ({ initAnalytics: () => {}, logPageView: (path: string) => state.viewed.push(path) }));
vi.mock("./explorer", () => ({
  ExplorerShell: ({ docId, children }: { docId: string; children: React.ReactNode }) => (
    <div data-testid="shell" data-doc={docId}>
      {children}
    </div>
  ),
}));
vi.mock("../pages/DocViewer", () => ({
  DocViewer: (props: { docId: string; address: string; arrival?: Arrival; onAddress?: (address: string) => void }) => {
    useEffect(() => {
      state.mounts.push({ docId: props.docId, openWhenMounted: state.open, arrival: props.arrival });
    }, []);
    return (
      <div data-testid="viewer">
        {props.docId}
        <button type="button" onClick={() => props.onAddress?.("acme-2027")}>
          Moved
        </button>
      </div>
    );
  },
}));

import { ViewerRoute } from "./ViewerRoute";
import { useFollowAddress } from "./resolve";
import { useRouteAnalytics } from "../routeAnalytics";

const PROJECTION: PublicDoc = {
  docId: "q3-plan-k3x9qa",
  address: "acme-q3",
  title: "Q3 plan",
  slug: "q3-plan",
  currentVersion: "v1",
  liveEpoch: "initial",
  marking: { enabled: false, label: "", footer: "" },
  sourceEntry: null,
  fileCount: 1,
  entry: "index.html",
  format: "html",
  visibility: "public",
  publicEdit: false,
  trusted: false,
  expiresAt: null,
};

const meta = (docId: string, address?: string) => ({ docId, title: "Q3 plan", ...(address ? { address } : {}) }) as DocMeta;

function Where() {
  const { pathname, search, hash } = useLocation();
  useRouteAnalytics();
  const navigate = useNavigate();
  return (
    <>
      <p data-testid="where">{`${pathname}${search}${hash}`}</p>
      <button type="button" onClick={() => navigate("/d/another")}>
        Elsewhere
      </button>
    </>
  );
}

async function visit(path: string) {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/d/:docId" element={<ViewerRoute />} />
          <Route path="/d/:docId/:versionId" element={<ViewerRoute />} />
        </Routes>
        <Where />
      </MemoryRouter>,
    );
  });
  // Let every stubbed answer land, however many steps the route takes.
  for (let i = 0; i < 5; i++) await act(async () => {});
}

const where = () => screen.getByTestId("where").textContent;
const viewer = () => screen.queryByTestId("viewer");

beforeEach(() => {
  vi.clearAllMocks();
  state.auth = { gate: "ready", user: { uid: "u-me" }, emailLower: "me@example.com", movingTo: null };
  state.record = {};
  state.open = 0;
  state.mounts = [];
  state.viewed = [];
  firestore.watchDoc.mockImplementation((id: string, onData: (m: DocMeta | null) => void, onError: (e: Error) => void) => {
    state.open += 1;
    queueMicrotask(() => {
      const found = state.record[id];
      if (found) onData(found as DocMeta);
      else onError(new Error("permission-denied"));
    });
    return () => {
      state.open -= 1;
    };
  });
  firestore.findMyDocByAddress.mockResolvedValue(null);
  firestore.getPublicDoc.mockResolvedValue(null);
  visibility.unlockDoc.mockResolvedValue(null);
});

describe("reaching a document by its id", () => {
  it("reads its record and nothing else, and the viewer opens on it while that listener is still open", async () => {
    state.record["q3-plan"] = meta("q3-plan");
    await visit("/d/q3-plan");

    expect(viewer()?.textContent).toContain("q3-plan");
    expect(screen.getByTestId("shell").getAttribute("data-doc")).toBe("q3-plan");
    expect(firestore.watchDoc).toHaveBeenCalledTimes(1);
    expect(firestore.findMyDocByAddress).not.toHaveBeenCalled();
    expect(firestore.getPublicDoc).not.toHaveBeenCalled();
    expect(visibility.unlockDoc).not.toHaveBeenCalled();
    // The viewer's own listener on the record attaches to this one: no second round trip.
    expect(state.mounts).toEqual([{ docId: "q3-plan", openWhenMounted: 1, arrival: { for: "u-me", k: "", denied: false } }]);
    expect(where()).toBe("/d/q3-plan");
  });

  it("moves the bar to the address it has now, keeping the version, the key and the place, without remounting the viewer", async () => {
    state.record["q3-plan-k3x9qa"] = meta("q3-plan-k3x9qa", "acme-q3");
    await visit("/d/q3-plan-k3x9qa/v2?k=KEY#slide=3");

    expect(where()).toBe("/d/acme-q3/v2?k=KEY#slide=3");
    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan-k3x9qa"]);
    // The key was presented at once, as it always is, and its answer handed on rather than asked again.
    expect(visibility.unlockDoc).toHaveBeenCalledTimes(1);
    expect(visibility.unlockDoc).toHaveBeenCalledWith("q3-plan-k3x9qa", "KEY");
    const arrival = state.mounts[0].arrival!;
    expect([arrival.for, arrival.k, arrival.denied]).toEqual(["u-me", "KEY", false]);
    await expect(arrival.reader).resolves.toBeNull();
  });

  it("counts one page view for the move, and the next real one", async () => {
    state.record["q3-plan-k3x9qa"] = meta("q3-plan-k3x9qa", "acme-q3");
    await visit("/d/q3-plan-k3x9qa");
    expect(where()).toBe("/d/acme-q3");
    expect(state.viewed).toEqual(["/d/q3-plan-k3x9qa"]);

    state.record.another = meta("another");
    fireEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
    for (let i = 0; i < 5; i++) await act(async () => {});
    expect(state.viewed).toEqual(["/d/q3-plan-k3x9qa", "/d/another"]);
  });

  it("follows the viewer to an address it moves to, with no new mount and no new page view", async () => {
    state.record["q3-plan"] = meta("q3-plan");
    await visit("/d/q3-plan?k=KEY#comment=t1");
    fireEvent.click(screen.getByRole("button", { name: "Moved" }));
    for (let i = 0; i < 3; i++) await act(async () => {});
    expect(where()).toBe("/d/acme-2027?k=KEY#comment=t1");
    expect(state.mounts).toHaveLength(1);
    expect(state.viewed).toEqual(["/d/q3-plan"]);
  });

  it("hands a public mirror on to the viewer, with the refused record, so neither is asked again", async () => {
    state.auth = { gate: "signed_out", user: null, emailLower: "", movingTo: null };
    firestore.getPublicDoc.mockResolvedValue({ ...PROJECTION, docId: "q3-plan", address: undefined });
    await visit("/d/q3-plan");

    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan"]);
    const arrival = state.mounts[0].arrival!;
    expect([arrival.for, arrival.k, arrival.denied]).toEqual(["", "", true]);
    await expect(arrival.reader).resolves.toMatchObject({ docId: "q3-plan" });
    expect(visibility.unlockDoc).not.toHaveBeenCalled();
    expect(firestore.findMyDocByAddress).not.toHaveBeenCalled();
    expect(where()).toBe("/d/q3-plan");
  });
});

describe("reaching a document by an address", () => {
  it("finds a member's own document by the address its owner gave it, asking nobody else", async () => {
    firestore.findMyDocByAddress.mockResolvedValue(meta("q3-plan-k3x9qa", "acme-q3"));
    await visit("/d/acme-q3");

    expect(firestore.findMyDocByAddress).toHaveBeenCalledWith("me@example.com", "acme-q3");
    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan-k3x9qa"]);
    expect(screen.getByTestId("shell").getAttribute("data-doc")).toBe("q3-plan-k3x9qa");
    expect(visibility.unlockDoc).not.toHaveBeenCalled();
    expect(where()).toBe("/d/acme-q3");
  });

  it("asks /unlock for anyone else, and moves an old address to the one it has now", async () => {
    state.auth = { gate: "signed_out", user: null, emailLower: "", movingTo: null };
    visibility.unlockDoc.mockResolvedValue(PROJECTION);
    await visit("/d/q3-old#pricing");

    expect(visibility.unlockDoc).toHaveBeenCalledWith("q3-old", null);
    expect(firestore.findMyDocByAddress).not.toHaveBeenCalled();
    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan-k3x9qa"]);
    await expect(state.mounts[0].arrival!.reader).resolves.toEqual(PROJECTION);
    expect(where()).toBe("/d/acme-q3#pricing");
  });

  it("opens a member's document at an old address from /unlock's bare answer, which the viewer does not take for a projection", async () => {
    visibility.unlockDoc.mockResolvedValue({ docId: "q3-plan-k3x9qa", address: "acme-q3" });
    await visit("/d/q3-old");

    expect(firestore.findMyDocByAddress).toHaveBeenCalledWith("me@example.com", "q3-old");
    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan-k3x9qa"]);
    await expect(state.mounts[0].arrival!.reader).resolves.toBeNull();
    expect(where()).toBe("/d/acme-q3");
  });

  it("opens a key holder's document from /unlock before auth has decided, reading nothing else", async () => {
    state.auth = { gate: "loading", user: null, emailLower: "", movingTo: null };
    visibility.unlockDoc.mockResolvedValue({ ...PROJECTION, visibility: "unlisted" });
    await visit("/d/q3-old/v1?k=KEY");

    expect(visibility.unlockDoc).toHaveBeenCalledTimes(1);
    expect(visibility.unlockDoc).toHaveBeenCalledWith("q3-old", "KEY");
    expect(firestore.watchDoc).not.toHaveBeenCalled();
    expect(state.mounts.map((m) => m.docId)).toEqual(["q3-plan-k3x9qa"]);
    expect(where()).toBe("/d/acme-q3/v1?k=KEY");
  });

  it("says Not here when nothing finds it, as for an absent id, and mounts no viewer", async () => {
    await visit("/d/nowhere");
    expect(screen.getByRole("heading", { name: "Not here" })).toBeTruthy();
    expect(viewer()).toBeNull();
    expect(visibility.unlockDoc).toHaveBeenCalledWith("nowhere", null);
    expect(where()).toBe("/d/nowhere");

    // Signed out, the same.
    cleanup();
    state.auth = { gate: "signed_out", user: null, emailLower: "", movingTo: null };
    state.mounts = [];
    await visit("/d/nowhere");
    expect(screen.getByRole("heading", { name: "Not here" })).toBeTruthy();
    expect(state.mounts).toEqual([]);
  });

  it("says Not here for a key /unlock refuses, without asking again without it", async () => {
    state.auth = { gate: "signed_out", user: null, emailLower: "", movingTo: null };
    await visit("/d/q3-old?k=WRONG");
    expect(screen.getByRole("heading", { name: "Not here" })).toBeTruthy();
    expect(visibility.unlockDoc.mock.calls).toEqual([["q3-old", "WRONG"]]);
  });
});

describe("the bar following a member's live record", () => {
  it("moves when its address changes, and says nothing before the record or while it stands still", () => {
    const onAddress = vi.fn();
    const { rerender } = renderHook((record: DocMeta | null) => useFollowAddress(record, onAddress), { initialProps: null as DocMeta | null });
    expect(onAddress).not.toHaveBeenCalled();
    rerender(meta("q3-plan-k3x9qa", "acme-q3"));
    rerender({ ...meta("q3-plan-k3x9qa", "acme-q3"), title: "Retitled" } as DocMeta);
    expect(onAddress.mock.calls).toEqual([["acme-q3"]]);
    rerender(meta("q3-plan-k3x9qa", "acme-2027"));
    // Moved back to its id: the address field is gone from the record.
    rerender(meta("q3-plan-k3x9qa"));
    expect(onAddress.mock.calls).toEqual([["acme-q3"], ["acme-2027"], ["q3-plan-k3x9qa"]]);
  });
});
