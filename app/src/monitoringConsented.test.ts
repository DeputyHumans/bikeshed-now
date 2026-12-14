// SPDX-License-Identifier: Apache-2.0
// What Sentry records with consent, and what a replay is built never to show (SPEC §15, ADR 0059).

import { describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({ replay: null as Record<string, unknown> | null, tracing: null as Record<string, unknown> | null }));

vi.mock("@sentry/browser", () => ({
  browserTracingIntegration: (options: Record<string, unknown>) => {
    seen.tracing = options;
    return { name: "BrowserTracing" };
  },
  replayIntegration: (options: Record<string, unknown>) => {
    seen.replay = options;
    return { name: "Replay" };
  },
  browserProfilingIntegration: () => ({ name: "BrowserProfiling" }),
  consoleLoggingIntegration: () => ({ name: "ConsoleLogs" }),
}));

import { consentedIntegrations } from "./monitoringConsented";

describe("consentedIntegrations", () => {
  const names = consentedIntegrations().map((i) => i.name);

  it("adds tracing, replay, profiling and console logs", () => {
    expect(names).toEqual(["BrowserTracing", "Replay", "BrowserProfiling", "ConsoleLogs"]);
  });

  it("masks every word and blocks every picture and every frame in a replay", () => {
    expect(seen.replay).toMatchObject({ maskAllText: true, maskAllInputs: true, blockAllMedia: true });
    expect(seen.replay!.block).toContain("iframe");
  });

  it("masks the attributes that can carry a document's name or address", () => {
    expect(seen.replay!.maskAttributes).toEqual(expect.arrayContaining(["href", "src", "title", "aria-label", "alt"]));
  });

  it("scrubs a replay's page address but leaves its masked DOM alone", () => {
    const scrub = seen.replay!.beforeAddRecordingEvent as (event: unknown) => unknown;
    expect(scrub({ type: 4, data: { href: "https://bikeshed.example/d/q3-memo" } })).toEqual({
      type: 4,
      data: { href: "https://bikeshed.example/d/:id" },
    });
    const snapshot = { type: 2, data: { node: { textContent: "/d/q3-memo" } } };
    expect(scrub(snapshot)).toBe(snapshot);
    expect(snapshot.data.node.textContent).toBe("/d/q3-memo");
  });

  it("names a page load by its route, never its address", () => {
    window.history.replaceState(null, "", "/d/q3-acquisition-memo/v3");
    const before = seen.tracing!.beforeStartSpan as (o: { name: string }) => { name: string };
    expect(before({ name: "/d/q3-acquisition-memo/v3" }).name).toBe("/d/:id/:id");
  });
});
