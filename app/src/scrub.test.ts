// SPDX-License-Identifier: Apache-2.0
// The browser's scrubber, against the vectors its server twin shares (SPEC §15, ADR 0059).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scrubDeep, scrubEventInPlace, scrubPath, scrubText } from "./scrub";

const vectors = JSON.parse(
  readFileSync(join(__dirname, "..", "..", "functions", "test", "fixtures", "scrub-vectors.json"), "utf8"),
) as { text: [string, string][]; deep: { in: unknown; out: unknown }[] };

describe("scrubText", () => {
  it.each(vectors.text)("%s", (input, expected) => {
    expect(scrubText(input)).toBe(expected);
  });

  it("is idempotent", () => {
    for (const [input] of vectors.text) {
      const once = scrubText(input);
      expect(scrubText(once)).toBe(once);
    }
  });

  it("keeps punctuation that only ends an address", () => {
    expect(scrubText("see (/d/q3-memo).")).toBe("see (/d/:id).");
    expect(scrubText("at https://bikeshed.example/d/q3-memo?k=1.")).toBe("at https://bikeshed.example/d/:id.");
  });
});

describe("scrubPath", () => {
  it("keeps build output, because hashed bundle names are nobody's content", () => {
    expect(scrubPath("/fonts/sans.woff2")).toBe("/fonts/sans.woff2");
  });
});

describe("scrubDeep", () => {
  it.each(vectors.deep.map((v, i) => [i, v] as const))("vector %i", (_, vector) => {
    const copy = structuredClone(vector.in);
    expect(scrubDeep(copy)).toEqual(vector.out);
  });
});

describe("scrubbing never reaches the caller's own objects", () => {
  it("leaves a logged object as the page logged it", () => {
    // The console integration hands Sentry the arguments console.info was
    // given; scrubbed in place, the developer's own console showed the ids gone.
    const logged = { doc: "/d/q3-memo/v3", list: ["/d/q3-memo"] };
    const log = { body: "opened /d/q3-memo", attributes: { "sentry.message.parameter.0": logged } };
    const out = scrubDeep(log);
    expect(logged).toEqual({ doc: "/d/q3-memo/v3", list: ["/d/q3-memo"] });
    expect(log.body).toBe("opened /d/q3-memo");
    expect((out.attributes["sentry.message.parameter.0"] as typeof logged).doc).toBe("/d/:id/:id");
  });

  it("scrubs an event the SDK keeps where it is, for the hook whose return is ignored", () => {
    const event: Record<string, unknown> = { transaction: "/d/q3-memo", user: { email: "a@example.com" }, urls: ["https://x.example/d/q3-memo"] };
    scrubEventInPlace(event);
    expect(event).toEqual({ transaction: "/d/:id", urls: ["https://x.example/d/:id"] });
  });

  it("replaces a structure deeper than any payload rather than passing it through", () => {
    let nested: Record<string, unknown> = { leak: "/d/q3-memo" };
    for (let i = 0; i < 20; i += 1) nested = { nested };
    expect(JSON.stringify(scrubDeep(nested))).not.toContain("q3-memo");
  });
});
