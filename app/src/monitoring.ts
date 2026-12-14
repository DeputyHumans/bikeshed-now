// SPDX-License-Identifier: Apache-2.0
// Sentry in the browser: what starts at once, what waits for consent, and who can turn it all off (SPEC §15, ADR 0059).

import { SENTRY_DSN, USE_EMULATORS } from "./config";
import { readConsent } from "./consent";
import type { SdkHandle } from "./monitoringSdk";

/**
 * Three gates, each answering a different question.
 *
 * 1. CONFIGURED. Nothing loads without a DSN, and nothing ever loads under the
 *    emulators, so a clone of this repository sends nothing to anybody.
 *
 * 2. THE ACCOUNT. A signed-in person who opted out of analytics is opted out of
 *    this too. Until the app knows who is signed in and what they chose, every
 *    report waits in `EnvelopeGate`: it is sent if they turn out to be signed
 *    out or opted in, and dropped if they opted out. The embed page has no
 *    account, so its preference is known from the start.
 *
 * 3. CONSENT. Errors and anonymous release-health sessions go without it: they
 *    carry no cookie, no identity and no document's name. Replay, tracing,
 *    profiling and console logs record what somebody did, so they start only
 *    once the visitor allows analytics, including when that happens partway
 *    through a page.
 *
 * The SDK itself is never in the first bundle. A listener installed at once
 * keeps the first few errors, and they are reported when it arrives.
 */

export type Preference = "unknown" | "in" | "out";

/** Errors kept from before the SDK arrives. */
const EARLY_LIMIT = 10;
/** Reports held while the account's preference is unknown. */
const HELD_LIMIT = 30;

/**
 * Hold, send or drop each report by the account's preference.
 *
 * A held report resolves at once: the SDK must not wait on a person signing in.
 * Exported for the test, which drives it without the SDK.
 */
export class EnvelopeGate {
  private held: Array<() => unknown> = [];

  constructor(private state: Preference = "unknown") {}

  get preference(): Preference {
    return this.state;
  }

  pass<T>(send: () => Promise<T>): Promise<T | Record<string, never>> {
    if (this.state === "in") return send();
    if (this.state === "unknown") {
      this.held.push(send);
      if (this.held.length > HELD_LIMIT) this.held.shift();
    }
    return Promise.resolve({});
  }

  set(state: Preference): void {
    this.state = state;
    if (state === "unknown") return;
    const held = this.held;
    this.held = [];
    if (state === "in") for (const send of held) void send();
  }
}

const gate = new EnvelopeGate();
const early: unknown[] = [];
let started = false;
let handle: SdkHandle | null = null;
// Consent given in this page, in case the browser would not store it.
let consentedHere = false;

export function monitoringConfigured(): boolean {
  return Boolean(SENTRY_DSN) && !USE_EMULATORS;
}

function keepError(event: ErrorEvent): void {
  if (early.length < EARLY_LIMIT) early.push(event.error ?? event.message);
}

function keepRejection(event: PromiseRejectionEvent): void {
  if (early.length < EARLY_LIMIT) early.push(event.reason);
}

/** After the page has painted and the browser is idle, so the SDK never delays a reader. */
function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => resolve(), { timeout: 3000 });
      else window.setTimeout(resolve, 1);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  });
}

/**
 * Start reporting, if this deployment asked for it. Safe to call twice.
 *
 * `account` says whether a person may be signed in here: the app passes true
 * and later tells this module what they chose; the embed page passes false.
 */
export function startMonitoring({ account }: { account: boolean }): Promise<void> {
  if (!monitoringConfigured() || started) return Promise.resolve();
  started = true;
  if (!account) gate.set("in");
  window.addEventListener("error", keepError);
  window.addEventListener("unhandledrejection", keepRejection);
  return afterFirstPaint().then(load);
}

async function load(): Promise<void> {
  try {
    const { startSdk } = await import("./monitoringSdk");
    handle = startSdk(SENTRY_DSN, gate);
  } catch {
    return;
  } finally {
    window.removeEventListener("error", keepError);
    window.removeEventListener("unhandledrejection", keepRejection);
  }
  for (const error of early.splice(0)) handle.captureEarly(error);
  if (consentedHere || readConsent() === "granted") await handle.startConsented();
  if (gate.preference === "out") handle.stopRecording();
}

/** What the account chose, once the app knows; "unknown" again while it changes. */
export function setMonitoringPreference(preference: Preference): void {
  gate.set(preference);
  if (preference === "out") handle?.stopRecording();
}

/** The visitor allowed analytics: start what records, if it has not started yet. */
export function monitoringConsentGranted(): void {
  consentedHere = true;
  void handle?.startConsented();
}

/** For the tests: forget everything this module started. */
export function resetMonitoringForTests(): void {
  started = false;
  handle = null;
  consentedHere = false;
  early.length = 0;
  gate.set("unknown");
}
