// SPDX-License-Identifier: Apache-2.0
// What tells two rows with one title apart, and that a title of its own needs nothing (SPEC §13).

import { describe, expect, test } from "vitest";
import { twinMarks } from "./duplicates";

const doc = (docId: string, title: string, forked = false) => ({ docId, title, forked });
const marks = (list: ReturnType<typeof doc>[]) => Object.fromEntries(twinMarks(list));

describe("twinMarks", () => {
  test("marks nothing in a list where every title is its own", () => {
    expect(marks([doc("a", "Plan"), doc("b", "Budget", true)])).toEqual({});
  });

  test("a lone fork among its twins is told apart by its mark, the rest by their ids", () => {
    expect(marks([doc("plan", "Plan"), doc("plan-k3", "Plan", true), doc("plan-2", "Plan"), doc("b", "Budget")])).toEqual({
      plan: { fork: false, id: true },
      "plan-k3": { fork: true, id: false },
      "plan-2": { fork: false, id: true },
    });
  });

  test("two forks of one title show their ids, which tell them apart where two marks would not", () => {
    expect(marks([doc("f1", "Plan (fork)", true), doc("f2", "Plan (fork)", true)])).toEqual({
      f1: { fork: true, id: true },
      f2: { fork: true, id: true },
    });
  });

  test("reads titles as a reader does: case and runs of spaces make no other title", () => {
    expect(Object.keys(marks([doc("a", " Q3  Plan"), doc("b", "q3 plan ")]))).toEqual(["a", "b"]);
  });

  test("one document listed twice is not a pair", () => {
    expect(marks([doc("a", "Plan"), doc("a", "Plan")])).toEqual({});
  });
});
