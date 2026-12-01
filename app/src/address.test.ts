// SPDX-License-Identifier: Apache-2.0
// How an address is written and made from a title, to the character the server's, and the calls that check, change and retire one (SPEC §2, §13, ADR 0048).

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADDRESS_RULE,
  addressFree,
  addressOf,
  addressWords,
  changeAddress,
  checkAddress,
  isOverBudget,
  isTaken,
  isValidAddress,
  listAddresses,
  retireAddress,
  slugify,
  suggestAddress,
} from "./address";

const SIXTY = "a".repeat(60);

/**
 * A fixed table, never the server's function run beside this one: two copies
 * compared with each other can drift together. Each row is what
 * functions/src/lib/folders.ts `slugify` and `isValidDocId` give for the input
 * (run over this table when it was written); a change to either side must
 * change this table, and the server's own copy of it, on purpose.
 */
const TABLE: [input: string, slug: string, valid: boolean][] = [
  ["Q3 plan", "q3-plan", false],
  ["  Q3  Plan  ", "q3-plan", false],
  ["Q3 plan (fork)", "q3-plan-fork", false],
  ["Invoice (copy)", "invoice-copy", false],
  ["Café menu", "caf-menu", false],
  ["naïve—résumé", "na-ve-r-sum", false],
  ["Hello, World!", "hello-world", false],
  ["---", "untitled", false],
  ["", "untitled", false],
  ["   ", "untitled", false],
  ["already-a-slug", "already-a-slug", true],
  ["UPPER_case_42", "upper-case-42", false],
  ["a--b", "a-b", false],
  ["-lead", "lead", false],
  ["trail-", "trail", false],
  ["日本語", "untitled", false],
  ["x 1 2 3", "x-1-2-3", false],
  ["Acme / Q4 / board deck", "acme-q4-board-deck", false],
  ["emoji 🚀 launch", "emoji-launch", false],
  ["tab\tand\nnewline", "tab-and-newline", false],
  ["a".repeat(70), SIXTY, false],
  // Cut at 60 after the trim, so the cut can leave a hyphen at the end.
  [`${"a".repeat(59)} b`, `${"a".repeat(59)}-`, false],
  ["123", "123", true],
  ["a", "a", true],
  ["acme-plan", "acme-plan", true],
  ["Acme-plan", "acme-plan", false],
  ["acme_plan", "acme-plan", false],
  ["acme.plan", "acme-plan", false],
  [SIXTY, SIXTY, true],
  [`${SIXTY}a`, SIXTY, false],
];

describe("slugify and isValidAddress, as the server has them", () => {
  it.each(TABLE)("%j slugs to %j, and is written as an address: %s", (input, slug, valid) => {
    expect(slugify(input)).toBe(slug);
    expect(isValidAddress(input)).toBe(valid);
  });
});

describe("suggestAddress", () => {
  it("is the title's slug, always one that may be saved", () => {
    expect(suggestAddress("Q3 plan (fork)")).toBe("q3-plan-fork");
    expect(suggestAddress(`${"a".repeat(59)} b`)).toBe("a".repeat(59));
    expect(suggestAddress("日本語")).toBe("untitled");
    for (const [input] of TABLE) expect(isValidAddress(suggestAddress(input))).toBe(true);
  });
});

describe("addressOf", () => {
  it("is the address its owner gave it, or its id", () => {
    expect(addressOf({ docId: "q3-plan-k3x9qa", address: "acme-q3" })).toBe("acme-q3");
    expect(addressOf({ docId: "q3-plan-k3x9qa" })).toBe("q3-plan-k3x9qa");
    expect(addressOf({ docId: "q3-plan-k3x9qa", address: "" })).toBe("q3-plan-k3x9qa");
  });
});

describe("what a check says", () => {
  it("in the dialogs' words, and which may be saved", () => {
    expect([addressWords({ status: "available" }), addressFree({ status: "available" })]).toEqual(["Available", true]);
    expect([addressWords({ status: "taken" }), addressFree({ status: "taken" })]).toEqual(["Taken", false]);
    expect([addressWords({ status: "yours" }), addressFree({ status: "yours" })]).toEqual(["One of its own", true]);
    expect(addressWords({ status: "yours", retired: true })).toBe("Retired, one of its own");
    expect([addressWords({ status: "reserved" }), addressFree({ status: "reserved" })]).toEqual(["Reserved", false]);
    expect(addressWords({ status: "invalid" })).toBe(ADDRESS_RULE);
    expect(ADDRESS_RULE).toBe("Lowercase letters, digits and single hyphens");
  });
});

describe("the calls", () => {
  afterEach(() => vi.unstubAllGlobals());

  function answering(status: number, body: unknown) {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", fetch);
    return () => fetch.mock.calls.map(([url, init]) => [url, JSON.parse(String(init?.body))]);
  }

  it("checks a candidate alone, or as one of a document's own", async () => {
    const sent = answering(200, { status: "available" });
    await checkAddress("acme-q3");
    await checkAddress("acme-q3", "q3-plan");
    expect(sent()).toEqual([
      ["/address", { candidate: "acme-q3" }],
      ["/address", { candidate: "acme-q3", id: "q3-plan" }],
    ]);
  });

  it("lists, moves and retires through the endpoints the contract names", async () => {
    const sent = answering(200, { address: "acme-q3", aliases: [] });
    await listAddresses("q3-plan");
    await changeAddress("q3-plan", "acme-q3");
    await retireAddress("q3-plan", "q3-old");
    expect(sent()).toEqual([
      ["/address", { id: "q3-plan" }],
      ["/organize", { kind: "doc", op: "address", id: "q3-plan", address: "acme-q3" }],
      ["/organize", { kind: "doc", op: "address", id: "q3-plan", retire: "q3-old" }],
    ]);
  });

  it("tells a taken address from a frozen document's 409, and the day's budget from other refusals", async () => {
    answering(409, { error: "taken" });
    const taken = await changeAddress("q3-plan", "acme-q3").catch((e: unknown) => e);
    expect(isTaken(taken)).toBe(true);

    answering(409, { error: "this document is in the Trash" });
    const frozen = await changeAddress("q3-plan", "acme-q3").catch((e: unknown) => e);
    expect(isTaken(frozen)).toBe(false);

    answering(429, { error: "too many checks today" });
    const over = await checkAddress("acme-q3").catch((e: unknown) => e);
    expect([isOverBudget(over), isTaken(over)]).toEqual([true, false]);

    answering(400, { error: "that address is reserved" });
    const reserved = await changeAddress("q3-plan", "docs").catch((e: unknown) => e);
    expect([isOverBudget(reserved), (reserved as Error).message]).toEqual([false, "that address is reserved"]);
  });

  it("says a non-owner's 403 in words about the owner", async () => {
    answering(403, {});
    const refused = await changeAddress("q3-plan", "acme-q3").catch((e: unknown) => e);
    expect((refused as Error).message).toBe("Only its owner can change the address.");
  });
});
