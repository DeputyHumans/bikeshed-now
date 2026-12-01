// SPDX-License-Identifier: Apache-2.0
// What tells two rows with one title apart, and that a title of its own needs nothing (SPEC §13).

import { describe, expect, test } from "vitest";
import { twinMarks } from "./duplicates";

const doc = (docId: string, title: string, forked = false, address?: string) => ({ docId, title, forked, ...(address ? { address } : {}) });
const marks = (list: ReturnType<typeof doc>[]) => Object.fromEntries(twinMarks(list));

describe("twinMarks", () => {
  test("marks nothing in a list where every title is its own", () => {
    expect(marks([doc("a", "Plan"), doc("b", "Budget", true)])).toEqual({});
  });

  test("a lone fork among its twins is told apart by its mark, the rest by their addresses", () => {
    expect(marks([doc("plan", "Plan"), doc("plan-k3", "Plan", true), doc("plan-2", "Plan"), doc("b", "Budget")])).toEqual({
      plan: { fork: false, address: "plan" },
      "plan-k3": { fork: true, address: null },
      "plan-2": { fork: false, address: "plan-2" },
    });
  });

  test("two forks of one title show their addresses, which tell them apart where two marks would not", () => {
    expect(marks([doc("f1", "Plan (fork)", true), doc("f2", "Plan (fork)", true)])).toEqual({
      f1: { fork: true, address: "f1" },
      f2: { fork: true, address: "f2" },
    });
  });

  test("shows the address its owner gave it, not its id", () => {
    expect(marks([doc("plan", "Plan"), doc("plan-k3x9qa", "Plan", false, "acme-plan")])).toEqual({
      plan: { fork: false, address: "plan" },
      "plan-k3x9qa": { fork: false, address: "acme-plan" },
    });
  });

  test("reads titles as a reader does: case and runs of spaces make no other title", () => {
    expect(Object.keys(marks([doc("a", " Q3  Plan"), doc("b", "q3 plan ")]))).toEqual(["a", "b"]);
  });

  test("one document listed twice is not a pair", () => {
    expect(marks([doc("a", "Plan"), doc("a", "Plan")])).toEqual({});
  });
});
