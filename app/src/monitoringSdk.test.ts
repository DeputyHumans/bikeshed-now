// SPDX-License-Identifier: Apache-2.0
// The Sentry client's options: what it collects, how every report is scrubbed, and the account's gate (SPEC §15, ADR 0059).

import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  const handlers = new Map<string, (event: unknown) => void>();
  return {
    handlers,
    init: vi.fn(),
    send: vi.fn(() => Promise.resolve({ statusCode: 200 })),
    client: { on: (name: string, fn: (event: unknown) => void) => handlers.set(name, fn) },
  };
});

vi.mock("@sentry/browser", async (original) => ({
  ...(await original<typeof import("@sentry/browser")>()),
  init: sdk.init,
  getClient: () => sdk.client,
  makeFetchTransport: () => ({ send: sdk.send, flush: () => Promise.resolve(true) }),
}));
vi.mock("./config", () => ({ APP_VERSION: "9.9.9" }));

import { EnvelopeGate } from "./monitoring";
import { DATA_COLLECTION, sentryOptions, startSdk } from "./monitoringSdk";

const DSN = "https://key@sentry.example/1";

beforeEach(() => {
  vi.clearAllMocks();
  sdk.handlers.clear();
});

describe("sentryOptions", () => {
  it("collects nothing about the person, and no request's body, query or cookies", () => {
    expect(DATA_COLLECTION).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    });
    expect(sentryOptions(DSN, new EnvelopeGate()).dataCollection).toBe(DATA_COLLECTION);
  });

  it("names the release by this build's version", () => {
    expect(sentryOptions(DSN, new EnvelopeGate()).release).toBe("bikeshed@9.9.9");
  });

  it("records a replay only for a session that hit an error", () => {
    const options = sentryOptions(DSN, new EnvelopeGate());
    expect(options.replaysSessionSampleRate).toBe(0);
    expect(options.replaysOnErrorSampleRate).toBe(1);
  });

  it("scrubs an error before it is sent", () => {
    const options = sentryOptions(DSN, new EnvelopeGate());
    const event = options.beforeSend!(
      {
        type: undefined,
        request: { url: "https://bikeshed.example/d/q3-acquisition-memo?k=1" },
        user: { email: "jane.doe@example.com" },
      },
      {},
    );
    expect(event).toEqual({ type: undefined, request: { url: "https://bikeshed.example/d/:id" } });
  });

  it("scrubs a breadcrumb, a span and a log", () => {
    const options = sentryOptions(DSN, new EnvelopeGate());
    expect(options.beforeBreadcrumb!({ category: "fetch", data: { url: "/d/q3-memo" } })).toEqual({
      category: "fetch",
      data: { url: "/d/:id" },
    });
    const span = options.beforeSendSpan!({ name: "GET /d/q3-memo", attributes: {} } as never);
    expect(span).toMatchObject({ name: "GET /d/:id" });
    const log = options.beforeSendLog!({ level: "info", message: "opened /folder/board-papers" } as never);
    expect(log).toMatchObject({ message: "opened /folder/:id" });
  });

  it("drops Firestore's reconnect warning from the logs, and keeps every other warning", () => {
    const send = sentryOptions(DSN, new EnvelopeGate()).beforeSendLog!;
    // As the console integration builds it from Firestore's logger: the
    // channel dropped, and the SDK is already reconnecting.
    const reconnect = {
      level: "warn",
      message:
        "[2026-12-18T18:28:15.558Z]  @firebase/firestore: Firestore (10.14.1): WebChannelConnection RPC 'Listen' stream 0x39649d2f transport errored: {\"type\":\"c\"}",
    };
    expect(send(reconnect as never)).toBeNull();
    // The realtime database's refusals are what presence is being diagnosed by.
    const refused = {
      level: "warn",
      message: "[2026-12-18T17:53:04.768Z]  @firebase/database: FIREBASE WARNING: set at /status/q3-memo/peers/s1 failed: permission_denied",
    };
    expect(send(refused as never)).toMatchObject({ level: "warn" });
    // Firestore's other warnings still say something.
    const other = { level: "warn", message: "[2026-12-18T18:28:15.558Z]  @firebase/firestore: Firestore (10.14.1): Could not reach Cloud Firestore backend." };
    expect(send(other as never)).toMatchObject({ level: "warn" });
  });

  it("drops a metric until the visitor allows what records the visit, and scrubs it after", () => {
    const metric = () => ({
      name: "page.opened",
      value: 1,
      type: "counter" as const,
      attributes: { page: "/d/q3-memo", "user.email": "jane.doe@example.com" },
    });
    expect(sentryOptions(DSN, new EnvelopeGate()).beforeSendMetric!(metric())).toBeNull();
    expect(sentryOptions(DSN, new EnvelopeGate(), () => true).beforeSendMetric!(metric())).toEqual({
      name: "page.opened",
      value: 1,
      type: "counter",
      attributes: { page: "/d/:id" },
    });
  });

  it("sends nothing until the account's preference is known, and nothing for a person who opted out", async () => {
    const gate = new EnvelopeGate();
    const transport = sentryOptions(DSN, gate).transport!({} as never);
    await transport.send([{}, []] as never);
    expect(sdk.send).not.toHaveBeenCalled();
    gate.set("in");
    expect(sdk.send).toHaveBeenCalledTimes(1);
    gate.set("out");
    await transport.send([{}, []] as never);
    expect(sdk.send).toHaveBeenCalledTimes(1);
  });
});

describe("startSdk", () => {
  it("lets metrics through once consent starts the consented integrations, in the same page", async () => {
    const handle = startSdk(DSN, new EnvelopeGate());
    const options = sdk.init.mock.calls[0]![0] as ReturnType<typeof sentryOptions>;
    const metric = { name: "page.opened", value: 1, type: "counter" as const };
    expect(options.beforeSendMetric!(metric)).toBeNull();
    await handle.startConsented();
    expect(options.beforeSendMetric!(metric)).toEqual(metric);
  });

  it("scrubs a replay's own event, which no beforeSend sees", () => {
    startSdk(DSN, new EnvelopeGate());
    const replayEvent = { type: "replay_event", urls: ["https://bikeshed.example/d/q3-acquisition-memo", "/folder/board-papers"] };
    sdk.handlers.get("postprocessEvent")!(replayEvent);
    expect(replayEvent.urls).toEqual(["https://bikeshed.example/d/:id", "/folder/:id"]);
  });
});
