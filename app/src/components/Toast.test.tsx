// SPDX-License-Identifier: Apache-2.0
// A busy toast lasts exactly as long as its work, and never swallows the outcome.

import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider, useToast } from "./Toast";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Render the provider and hand back its API, as any component would see it. */
function mount() {
  let api!: ReturnType<typeof useToast>;
  function Probe() {
    api = useToast();
    return null;
  }
  render(
    <ToastProvider>
      <Probe />
    </ToastProvider>,
  );
  return api;
}

const busyToast = () => document.querySelector(".toast-busy");

afterEach(() => {
  vi.useRealTimers();
});

describe("toast.during", () => {
  it("shows the message, with a spinner and no dismiss, while the work runs", () => {
    const toast = mount();
    const work = deferred<string>();

    act(() => void toast.during("Duplicating…", work.promise));

    expect(busyToast()?.textContent).toBe("Duplicating…");
    expect(busyToast()?.getAttribute("role")).toBe("status");
    expect(busyToast()?.querySelector(".spinner")).not.toBeNull();
    // Dismissing would hide the work, not stop it.
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });

  it("goes when the work succeeds, and hands back its value", async () => {
    const toast = mount();
    const work = deferred<string>();
    let returned: Promise<string> | undefined;

    act(() => {
      returned = toast.during("Renaming…", work.promise);
    });
    await act(async () => work.resolve("copy-1"));

    expect(busyToast()).toBeNull();
    await expect(returned).resolves.toBe("copy-1");
  });

  it("goes when the work fails, and leaves the failure to the caller", async () => {
    // Vitest fails the run on an unhandled rejection, so this also proves the
    // toast's own bookkeeping does not raise one: only the caller's chain
    // below handles the error.
    const toast = mount();
    const work = deferred<string>();
    let caught: Error | undefined;

    act(() => {
      void toast.during("Revoking…", work.promise).catch((e: Error) => {
        caught = e;
      });
    });
    await act(async () => work.reject(new Error("denied")));

    expect(busyToast()).toBeNull();
    expect(caught?.message).toBe("denied");
  });

  it("stays past the four seconds an info toast gets", () => {
    // A slow cold start is exactly the case this exists for.
    vi.useFakeTimers();
    const toast = mount();
    const work = deferred<void>();

    act(() => void toast.during("Moving to the Trash…", work.promise));
    act(() => vi.advanceTimersByTime(10_000));

    expect(busyToast()).not.toBeNull();
  });

  it("keeps one with an action, Undo above all, long enough to reach, and a plain one only four seconds", () => {
    vi.useFakeTimers();
    const toast = mount();
    act(() => toast.show("“Q3 plan” is in the Trash.", { label: "Undo", onSelect: () => {} }));
    act(() => toast.show("Saved."));
    act(() => vi.advanceTimersByTime(5_000));
    const after5 = [screen.queryByRole("button", { name: "Undo" }) !== null, screen.queryByText("Saved.") !== null];
    act(() => vi.advanceTimersByTime(5_500));
    expect({ after5, after10: screen.queryByRole("button", { name: "Undo" }) !== null }).toEqual({ after5: [true, false], after10: false });
  });
});

describe("an error toast", () => {
  it("stays a full minute, then goes by itself", () => {
    // Long enough to be read, not so long that a few failures pile up a stack
    // somebody has to close one by one.
    vi.useFakeTimers();
    const toast = mount();
    act(() => toast.error("an expiry must be in the future"));
    act(() => vi.advanceTimersByTime(59_999));
    const atMinute = screen.queryByRole("alert") !== null;
    act(() => vi.advanceTimersByTime(1));
    expect({ atMinute, after: screen.queryByRole("alert") !== null }).toEqual({ atMinute: true, after: false });
  });

  it("goes at once when dismissed", () => {
    vi.useFakeTimers();
    const toast = mount();
    act(() => toast.error("Couldn’t save."));
    act(() => screen.getByRole("button", { name: "Dismiss" }).click());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("an action that names a status", () => {
  it("carries its mark beside its words, and still does what it says", () => {
    const toast = mount();
    const onSelect = vi.fn();
    act(() => toast.show("Published. Only you can read it.", { label: "Private", icon: "lock", onSelect }));
    const button = screen.getByRole("button", { name: "Private" });
    // The mark is decoration: the name stays the words.
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(button.hasAttribute("data-icon")).toBe(true);
    act(() => button.click());
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByText("Published. Only you can read it.")).toBeNull();
  });

  it("draws no mark for a plain action", () => {
    const toast = mount();
    act(() => toast.show("“Q3 plan” is in the Trash.", { label: "Undo", onSelect: () => {} }));
    const button = screen.getByRole("button", { name: "Undo" });
    expect(button.querySelector("svg")).toBeNull();
    expect(button.hasAttribute("data-icon")).toBe(false);
  });
});

describe("its timers", () => {
  it("leaves none running once the provider is gone, so none fires into a tree that isn't there", () => {
    // A timer firing after its test's page was torn down is an unhandled error the run fails on, and in the app it would update a
    // provider that is gone.
    vi.useFakeTimers();
    let api!: ReturnType<typeof useToast>;
    function Probe() {
      api = useToast();
      return null;
    }
    const { unmount } = render(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    );
    const before = vi.getTimerCount();
    act(() => {
      api.error("Couldn’t save.");
      api.show("Saved.");
      api.show("“Q3 plan” is in the Trash.", { label: "Undo", onSelect: () => {} });
    });
    expect(vi.getTimerCount()).toBe(before + 3);
    unmount();
    expect(vi.getTimerCount()).toBe(before);
  });

  it("clears a toast's timer when it is dismissed", () => {
    vi.useFakeTimers();
    const toast = mount();
    const before = vi.getTimerCount();
    act(() => toast.error("Couldn’t save."));
    expect(vi.getTimerCount()).toBe(before + 1);
    act(() => screen.getByRole("button", { name: "Dismiss" }).click());
    expect(vi.getTimerCount()).toBe(before);
  });
});
