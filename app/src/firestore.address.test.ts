// SPDX-License-Identifier: Apache-2.0
// A member finds their own document by the address its owner gave it, in the one query shape the list rule allows (SPEC §5, ADR 0048).

import { expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  limit: vi.fn((n: number) => ({ limit: n })),
  getDocs: vi.fn(),
}));
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: vi.fn((_db: unknown, name: string) => ({ collection: name })),
  query: vi.fn((...parts: unknown[]) => parts),
  where: calls.where,
  limit: calls.limit,
  getDocs: calls.getDocs,
}));
import { findMyDocByAddress } from "./firestore";

it("asks among the caller's own documents for the one whose address is the value, and names it by its id", async () => {
  calls.getDocs.mockResolvedValueOnce({ docs: [{ id: "q3-plan-k3x9qa", data: () => ({ title: "Q3 plan", address: "acme-q3" }) }] });
  const found = await findMyDocByAddress("me@example.com", "acme-q3");
  expect(found).toEqual({ docId: "q3-plan-k3x9qa", title: "Q3 plan", address: "acme-q3" });
  const [query] = calls.getDocs.mock.calls[0] as [unknown[]];
  expect(query).toEqual([
    { collection: "docs" },
    { field: "members", op: "array-contains", value: "me@example.com" },
    { field: "address", op: "==", value: "acme-q3" },
    { limit: 1 },
  ]);
});

it("is null when none of the caller's documents has that address now", async () => {
  calls.getDocs.mockResolvedValueOnce({ docs: [] });
  expect(await findMyDocByAddress("me@example.com", "q3-old")).toBeNull();
});
