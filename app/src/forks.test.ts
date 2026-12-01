// SPDX-License-Identifier: Apache-2.0
// What the fork client sends: the title and folder the dialog asked for, and nothing it was not given (SPEC §21).

import { afterEach, describe, expect, it, vi } from "vitest";
import { forkDoc } from "./forks";

function sent() {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ docId: "f", versionId: "v1", title: "T" }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  return () => JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
}

afterEach(() => vi.unstubAllGlobals());

describe("forkDoc", () => {
  it("sends the title and the folder it is given", async () => {
    const body = sent();
    await forkDoc("q3-plan", { title: "Q3 plan (fork)", folderId: "plans", versionId: "v2", linkKey: "KEY" });
    expect(body()).toEqual({ op: "create", docId: "q3-plan", versionId: "v2", folderId: "plans", title: "Q3 plan (fork)", k: "KEY" });
  });

  it("sends the address the fork is to be born at", async () => {
    const body = sent();
    await forkDoc("q3-plan", { title: "Acme plan", address: "acme-plan" });
    expect(body()).toEqual({ op: "create", docId: "q3-plan", title: "Acme plan", address: "acme-plan" });
  });

  it("leaves out what it was not given, so the server keeps the original's title and files it at the root", async () => {
    const body = sent();
    await forkDoc("q3-plan", { folderId: null });
    expect(body()).toEqual({ op: "create", docId: "q3-plan" });
  });
});
