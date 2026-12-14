// SPDX-License-Identifier: Apache-2.0
// Sentry's three gates in the browser: configured, the account's preference, and consent (SPEC §15, ADR 0059).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ dsn: "", emulators: false, consent: "unset" as "unset" | "granted" | "denied" }));
const handle = vi.hoisted(() => ({
  captureEarly: vi.fn(),
  startConsented: vi.fn(() => Promise.resolve()),
  stopRecording: vi.fn(),
}));
const startSdk = vi.hoisted(() => vi.fn(() => handle));

// Stubbed, never read from the ambient app/.env.local that Vitest loads.
vi.mock("./config", () => ({
  get SENTRY_DSN() {
    return state.dsn;
  },
  get USE_EMULATORS() {
    return state.emulators;
  },
}));
vi.mock("./consent", () => ({ readConsent: () => state.consent }));
vi.mock("./monitoringSdk", () => ({ startSdk }));

import {
  EnvelopeGate,
  monitoringConfigured,
  monitoringConsentGranted,
  resetMonitoringForTests,
  setMonitoringPreference,
  startMonitoring,
} from "./monitoring";

beforeEach(() => {
  state.dsn = "https://key@sentry.example/1";
  state.emulators = false;
  state.consent = "unset";
  resetMonitoringForTests();
  vi.clearAllMocks();
});

afterEach(() => resetMonitoringForTests());

describe("EnvelopeGate", () => {
  it("holds reports until the preference is known, then sends them in order", async () => {
    const gate = new EnvelopeGate();
    const sent: number[] = [];
    await gate.pass(async () => sent.push(1));
    await gate.pass(async () => sent.push(2));
    expect(sent).toEqual([]);
    gate.set("in");
    expect(sent).toEqual([1, 2]);
    await gate.pass(async () => sent.push(3));
    expect(sent).toEqual([1, 2, 3]);
  });

  it("drops what it held, and everything after, for a person who opted out", async () => {
    const gate = new EnvelopeGate();
    const send = vi.fn(async () => ({}));
    await gate.pass(send);
    gate.set("out");
    await gate.pass(send);
    gate.set("in");
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps only the newest thirty while it waits", async () => {
    const gate = new EnvelopeGate();
    const sent: number[] = [];
    for (let i = 0; i < 40; i += 1) await gate.pass(async () => sent.push(i));
    gate.set("in");
    expect(sent).toHaveLength(30);
    expect(sent[0]).toBe(10);
  });
});

describe("startMonitoring", () => {
  it("loads nothing without a DSN", async () => {
    state.dsn = "";
    await startMonitoring({ account: false });
    expect(monitoringConfigured()).toBe(false);
    expect(startSdk).not.toHaveBeenCalled();
  });

  it("loads nothing under the emulators", async () => {
    state.emulators = true;
    await startMonitoring({ account: false });
    expect(startSdk).not.toHaveBeenCalled();
  });

  it("reports an error the page threw before the SDK arrived", async () => {
    const loaded = startMonitoring({ account: false });
    const error = new Error("early");
    window.dispatchEvent(new ErrorEvent("error", { error, message: "early" }));
    await loaded;
    expect(startSdk).toHaveBeenCalledTimes(1);
    expect(handle.captureEarly).toHaveBeenCalledWith(error);
  });

  it("starts what records at once for a visitor who already allowed it", async () => {
    state.consent = "granted";
    await startMonitoring({ account: false });
    expect(handle.startConsented).toHaveBeenCalledTimes(1);
  });

  it("starts what records when consent is given later in the same page", async () => {
    await startMonitoring({ account: false });
    expect(handle.startConsented).not.toHaveBeenCalled();
    state.consent = "granted";
    monitoringConsentGranted();
    expect(handle.startConsented).toHaveBeenCalledTimes(1);
  });

  it("starts what records when consent came before the SDK, even if the browser kept no record of it", async () => {
    const loaded = startMonitoring({ account: false });
    monitoringConsentGranted();
    await loaded;
    expect(handle.startConsented).toHaveBeenCalledTimes(1);
  });

  it("stops recording for a person who opts out", async () => {
    await startMonitoring({ account: true });
    setMonitoringPreference("out");
    expect(handle.stopRecording).toHaveBeenCalledTimes(1);
  });

  it("starts once however often it is called", async () => {
    await Promise.all([startMonitoring({ account: false }), startMonitoring({ account: false })]);
    expect(startSdk).toHaveBeenCalledTimes(1);
  });
});
