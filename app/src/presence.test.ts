// SPDX-License-Identifier: Apache-2.0
// Presence lifetime, per-session ownership and user aggregation across reconnects and multiple tabs (SPEC §16).

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { joinPresence, READER_WINDOW_MS, watchPeers, watchReaders } from "./presence";

const calls = vi.hoisted(() => ({
  rtdb: {} as object | null, value: vi.fn(), disconnect: vi.fn(), set: vi.fn(async (_path: string, _payload: unknown) => {}), remove: vi.fn(async (_path: string) => {}),
  token: null as ((user: unknown) => void) | null,
}));
vi.mock("./firebase", () => ({ get rtdb() { return calls.rtdb; }, auth: {} }));
vi.mock("firebase/auth", () => ({
  onIdTokenChanged: (_auth: unknown, listener: (user: unknown) => void) => { calls.token = listener; return () => {}; },
}));
vi.mock("firebase/database", () => ({
  ref: (_database: unknown, path: string) => path,
  onValue: calls.value, onDisconnect: calls.disconnect,
  set: calls.set, remove: calls.remove, serverTimestamp: () => 123,
}));

beforeEach(() => {
  calls.rtdb = {};
  vi.useFakeTimers(); vi.setSystemTime(10_000); vi.clearAllMocks();
  calls.value.mockReturnValue(vi.fn());
  calls.disconnect.mockReturnValue({ remove: vi.fn(async () => {}), cancel: vi.fn(async () => {}) });
});
afterEach(() => { vi.useRealTimers(); });
const focus = { elementId: "p", exact: "words", prefix: "", suffix: "", start: 0, end: 5 };
const view = (viewport: number) => () => ({ viewport, place: null });
const connect = async (index = 0) => {
  calls.value.mock.calls[index][1]({ val: () => true });
  await Promise.resolve(); await Promise.resolve();
};

it("never resurrects a departed peer from queued focus or viewport throttles", async () => {
  const peer = joinPresence("d", "u", "A@example.test", "A", "edit");
  await connect();
  peer.setFocus(focus); peer.setFocus({ ...focus, start: 1 });
  peer.setView(view(0.1)); peer.setView(view(0.9));
  peer.leave(); const writes = calls.set.mock.calls.length;
  await vi.advanceTimersByTimeAsync(1_000);
  expect(calls.set).toHaveBeenCalledTimes(writes);
});

it("does not announce after a pending disconnect registration resolves following leave", async () => {
  let armed = () => {};
  calls.disconnect.mockReturnValue({ remove: () => new Promise<void>((resolve) => { armed = resolve; }), cancel: vi.fn(async () => {}) });
  const peer = joinPresence("d", "u", "a@example.test", "A", "edit");
  calls.value.mock.calls[0][1]({ val: () => true });
  peer.leave(); armed(); await Promise.resolve(); await Promise.resolve();
  expect(calls.set).not.toHaveBeenCalled();
});

it("ignores every setter on a handle after it leaves", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); peer.leave(); const writes = calls.set.mock.calls.length;
  peer.setMode("edit"); peer.setComposing("thread"); peer.setFocus(focus); peer.setView(view(0.5));
  await vi.advanceTimersByTimeAsync(1_000);
  expect(calls.set).toHaveBeenCalledTimes(writes);
});

it("broadcasts the trailing null focus so an old peer selection disappears", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); peer.setFocus(focus); peer.setFocus(null);
  await vi.advanceTimersByTimeAsync(200);
  expect(calls.set.mock.calls.at(-1)?.[1]).not.toHaveProperty("focus");
  peer.leave();
});

it("gives two tabs of one account distinct records and removes only the leaving tab", async () => {
  const first = joinPresence("d", "u", "a@example.test", "A", "edit");
  const second = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(0); await connect(1);
  const paths = calls.set.mock.calls.map((row) => row[0]);
  expect(new Set(paths).size).toBe(2);
  expect(calls.set.mock.calls.map((row) => row[1])).toEqual([
    expect.objectContaining({ uid: "u", mode: "edit" }), expect.objectContaining({ uid: "u", mode: "view" }),
  ]);
  second.leave(); expect(calls.remove).toHaveBeenCalledWith(paths[1]);
  expect(calls.remove).not.toHaveBeenCalledWith(paths[0]);
  first.leave();
});

it("groups session records by person and retains editing while any tab edits, including legacy records", () => {
  const seen = vi.fn();
  watchPeers("d", "self", seen);
  const sample = {
    tabA: { uid: "u", email: "a@example.test", name: "A", mode: "edit", focus, lastChanged: 10 },
    tabB: { uid: "u", email: "a@example.test", name: "A", mode: "view", lastChanged: 20 },
    legacy: { email: "old@example.test", name: "Old", mode: "view", lastChanged: 5 },
    ownTab: { uid: "self", email: "me@example.test", mode: "edit", lastChanged: 30 },
  };
  calls.value.mock.calls[0][1]({ val: () => sample });
  expect(seen.mock.calls[0][0]).toEqual([
    expect.objectContaining({ uid: "u", mode: "edit", focus }),
    expect.objectContaining({ uid: "legacy", mode: "view" }),
  ]);
});

it("without a database URL every presence operation is inert and readers receive an empty list", () => {
  calls.rtdb = null;
  const peer = joinPresence("d", "u", "a@example.test", "A", "edit");
  peer.setMode("view"); peer.setFocus(focus); peer.setView(view(0.2)); peer.setComposing("t"); peer.leave();
  const seen = vi.fn(); watchPeers("d", "u", seen)();
  expect(seen).toHaveBeenCalledWith([]);
  expect(calls.value).not.toHaveBeenCalled();
  expect(calls.set).not.toHaveBeenCalled();
});

it("one page observes edit to view to absent when a person's sessions depart in order", () => {
  const seen = vi.fn(); watchPeers("d", "self", seen);
  const notify = (value: unknown) => calls.value.mock.calls[0][1]({ val: () => value });
  const editor = { uid: "u", email: "a@example.test", mode: "edit", lastChanged: 1 };
  const reader = { uid: "u", email: "a@example.test", mode: "view", lastChanged: 2 };
  notify({ first: editor, second: reader });
  notify({ second: reader });
  notify(null);
  expect(seen.mock.calls.map(([peers]) => peers.map((p: { mode: string }) => p.mode))).toEqual([["edit"], ["view"], []]);
});

it("a delayed throttle timer cannot overwrite a newer immediate focus update", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); peer.setFocus(focus); peer.setFocus({ ...focus, exact: "older" });
  vi.setSystemTime(11_000); // Input may run before an overdue timer after a busy frame.
  peer.setFocus({ ...focus, exact: "newest" });
  await vi.advanceTimersByTimeAsync(200);
  expect(calls.set.mock.calls.at(-1)?.[1]).toHaveProperty("focus.exact", "newest");
  peer.leave();
});

it("sends the slide at once when it changes, never twice for the same one, and drops it for a document without pages", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); const before = calls.set.mock.calls.length;
  peer.setSlide(3);
  expect(calls.set.mock.calls.at(-1)?.[1]).toHaveProperty("slide", 3);
  peer.setSlide(3);
  expect(calls.set).toHaveBeenCalledTimes(before + 1);
  peer.setSlide(null);
  expect(calls.set.mock.calls.at(-1)?.[1]).not.toHaveProperty("slide");
  // What the rules refuse is never sent: it would cost the whole record.
  peer.setSlide(1.5); peer.setSlide(-1); peer.setSlide(10_000);
  expect(calls.set).toHaveBeenCalledTimes(before + 2);
  peer.leave();
});

it("reads the view once per throttle window, when it is sent, and sends the place only in the shape the rules accept", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect();
  const place = { a: "intro", b: "pricing", at: 0.25 };
  peer.setView(() => ({ viewport: 0.1, place }));
  expect(calls.set.mock.calls.at(-1)?.[1]).toMatchObject({ viewport: 0.1, place });
  const read = vi.fn(() => ({ viewport: 0.5, place: { a: "x".repeat(201), at: 0.5 } }));
  peer.setView(read); peer.setView(read); peer.setView(read);
  expect(read).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(500);
  expect(read).toHaveBeenCalledTimes(1);
  const sent = calls.set.mock.calls.at(-1)?.[1];
  expect(sent).toHaveProperty("viewport", 0.5);
  expect(sent).not.toHaveProperty("place");
  peer.leave();
});

it("gives each person the slide and place of the session it reads them from, and ignores a malformed one", () => {
  const seen = vi.fn();
  watchPeers("d", "self", seen);
  calls.value.mock.calls[0][1]({
    val: () => ({
      older: { uid: "u", email: "a@example.test", mode: "view", slide: 1, place: { a: "one", at: 0 }, lastChanged: 10 },
      newer: { uid: "u", email: "a@example.test", mode: "view", slide: 4, place: { a: "four", b: "five", at: 0.5 }, lastChanged: 20 },
      odd: { uid: "v", email: "b@example.test", mode: "view", slide: 2.5, place: { at: 0.5 }, lastChanged: 5 },
    }),
  });
  const [peers] = seen.mock.calls[0];
  expect(peers.find((p: { uid: string }) => p.uid === "u")).toMatchObject({ slide: 4, place: { a: "four", b: "five", at: 0.5 } });
  const odd = peers.find((p: { uid: string }) => p.uid === "v");
  expect(odd.slide).toBeUndefined();
  expect(odd.place).toBeUndefined();
});

it("sends whom this tab follows at once, never twice for the same person, drops it on letting go, and never sends what the rules refuse", async () => {
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); const before = calls.set.mock.calls.length;
  peer.setFollowing("leader");
  expect(calls.set.mock.calls.at(-1)?.[1]).toHaveProperty("following", "leader");
  peer.setFollowing("leader");
  expect(calls.set).toHaveBeenCalledTimes(before + 1);
  // Every later write carries it, because each write is the whole record.
  peer.setSlide(2);
  expect(calls.set.mock.calls.at(-1)?.[1]).toMatchObject({ following: "leader", slide: 2 });
  peer.setFollowing(null);
  expect(calls.set.mock.calls.at(-1)?.[1]).not.toHaveProperty("following");
  const sent = calls.set.mock.calls.length;
  // One's own uid and an over-long one would cost the whole record; neither is sent.
  peer.setFollowing("u"); peer.setFollowing("x".repeat(129)); peer.setFollowing("");
  expect(calls.set).toHaveBeenCalledTimes(sent);
  peer.leave();
});

it("marks a person as following this reader when any of their tabs does, and not when they follow somebody else", () => {
  const seen = vi.fn();
  watchPeers("d", "self", seen);
  calls.value.mock.calls[0][1]({
    val: () => ({
      // The tab that follows is the OLDER one: the newest session gives the
      // person's place, but following is an OR across their tabs.
      following: { uid: "u", email: "a@example.test", mode: "view", following: "self", lastChanged: 10 },
      idle: { uid: "u", email: "a@example.test", mode: "view", lastChanged: 20 },
      elsewhere: { uid: "v", email: "b@example.test", mode: "view", following: "u", lastChanged: 5 },
      plain: { uid: "w", email: "c@example.test", mode: "view", lastChanged: 5 },
    }),
  });
  const [peers] = seen.mock.calls[0];
  const of = (uid: string) => peers.find((p: { uid: string }) => p.uid === uid);
  expect(of("u").followsYou).toBe(true);
  expect(of("v").followsYou).toBeUndefined();
  expect(of("w").followsYou).toBeUndefined();
});

it("reports a refused record once per run, with timings and no names, and says when the tab is back", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const peer = joinPresence("secret-doc", "uid-7", "Jane.Doe@example.test", "Jane", "view");
  // The sign-in token was renewed 300 ms before the connection came up, and
  // has an hour left.
  vi.setSystemTime(9_700);
  calls.token?.({ stsTokenManager: { expirationTime: 9_700 + 3_600_000 } });
  vi.setSystemTime(10_000);
  calls.set.mockRejectedValueOnce(new Error("PERMISSION_DENIED")).mockRejectedValueOnce(new Error("PERMISSION_DENIED"));
  await connect();
  peer.setSlide(2);
  await Promise.resolve(); await Promise.resolve();
  expect(warn).toHaveBeenCalledTimes(1);
  const line = String(warn.mock.calls[0][0]);
  expect(line).toBe(
    "presence: refused connected=0ms token=300ms tokenLeft=3599700ms visibility=visible mode=view first=yes fields=none answered=0ms",
  );
  for (const secret of ["secret-doc", "uid-7", "jane", "example.test"]) expect(line.toLowerCase()).not.toContain(secret);
  expect(info).not.toHaveBeenCalled();
  // The next write goes through: one line says how long the tab was missing.
  vi.setSystemTime(12_500);
  peer.setSlide(3);
  await Promise.resolve(); await Promise.resolve();
  expect(info).toHaveBeenCalledTimes(1);
  expect(info.mock.calls[0][0]).toBe("presence: recovered after=2500ms refused=2");
  peer.setSlide(4);
  await Promise.resolve(); await Promise.resolve();
  expect(info).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(1);
  peer.leave();
  warn.mockRestore(); info.mockRestore();
});

it("a record that is accepted reports nothing", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const peer = joinPresence("d", "u", "a@example.test", "A", "view");
  await connect(); peer.setSlide(1);
  await Promise.resolve(); await Promise.resolve();
  expect(warn).not.toHaveBeenCalled();
  expect(info).not.toHaveBeenCalled();
  peer.leave();
  warn.mockRestore(); info.mockRestore();
});

it("counts the readers heard from within the window by the database's clock, takes the count again when one's window ends, and is none when refused (ADR 0061)", async () => {
  const counts: number[] = [];
  const stop = watchReaders("d", (n) => counts.push(n));
  const [entries, offset] = calls.value.mock.calls;
  expect(entries[0]).toBe("status/d/readers");
  expect(offset[0]).toBe(".info/serverTimeOffset");
  // The database's clock is 1,000 s ahead of this device's, which reads 10 s.
  offset[1]({ val: () => 1_000_000 });
  const at = 1_010_000;
  entries[1]({ val: () => ({ now: at, earlier: at - 100_000, gone: at - READER_WINDOW_MS - 1, odd: "x" }) });
  expect(counts.at(-1)).toBe(2);
  // A minute on, with no new beat from it, the earlier one is out of the window.
  await vi.advanceTimersByTimeAsync(60_000);
  expect(counts.at(-1)).toBe(1);
  // Refused, as when this reader stops being a member: nobody is counted, and
  // nothing is left waiting to count them again.
  entries[2](new Error("permission_denied"));
  expect(counts.at(-1)).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  stop();
  const after = counts.length;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(counts).toHaveLength(after);
});

it("the last reader's window ending leaves no timer behind", async () => {
  const counts: number[] = [];
  watchReaders("d", (n) => counts.push(n));
  const [entries, offset] = calls.value.mock.calls;
  offset[1]({ val: () => 0 });
  entries[1]({ val: () => ({ only: 10_000 }) });
  expect(counts.at(-1)).toBe(1);
  await vi.runAllTimersAsync();
  expect(counts.at(-1)).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it("without a realtime database, nobody is counted", () => {
  calls.rtdb = null;
  const cb = vi.fn();
  watchReaders("d", cb)();
  expect(cb).toHaveBeenCalledWith(0);
  expect(calls.value).not.toHaveBeenCalled();
});
