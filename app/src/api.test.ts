// SPDX-License-Identifier: Apache-2.0
// What a refused request says to the person who made it (SPEC §2).

import { afterEach, describe, expect, test, vi } from "vitest";
import { post } from "./api";

function answer(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })));
}

afterEach(() => vi.unstubAllGlobals());

describe("a 403", () => {
  test("from an endpoint that says why, to someone allowed to know, is said as the server said it, as a sentence", async () => {
    answer(403, { error: "you can give access only up to your own: can edit" });
    await expect(post("/access", {}, { forbidden: "Not yours.", speaks: true })).rejects.toThrow("You can give access only up to your own: can edit");
  });

  test("that says nothing, as one to a stranger does, is the caller's own words", async () => {
    answer(403, undefined);
    await expect(post("/access", {}, { forbidden: "Not yours.", speaks: true })).rejects.toThrow("Not yours.");
  });

  test("from an endpoint that does not speak keeps the caller's words, whatever its body says", async () => {
    answer(403, { error: "an internal reason" });
    await expect(post("/trust", {}, { forbidden: "Not yours." })).rejects.toThrow("Not yours.");
  });
});
