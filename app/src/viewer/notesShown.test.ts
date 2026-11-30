// SPDX-License-Identifier: Apache-2.0
// The tab's speaker notes switch, and its menu entry (SPEC §6).

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { notesMenuEntry, setNotesShown, useNotesShown } from "./notesShown";

afterEach(() => act(() => setNotesShown(true)));

describe("the speaker notes switch", () => {
  it("starts shown, and one flip reaches every viewer in the tab", () => {
    const a = renderHook(() => useNotesShown());
    const b = renderHook(() => useNotesShown());
    expect(a.result.current[0]).toBe(true);
    act(() => a.result.current[1](false));
    expect(b.result.current[0]).toBe(false);
  });

  it("is a menu entry that says what pressing it will do, and does it", () => {
    const set = vi.fn();
    const shown = notesMenuEntry(true, set);
    expect(shown.label).toBe("Hide speaker notes");
    shown.onSelect();
    expect(set).toHaveBeenLastCalledWith(false);
    const hidden = notesMenuEntry(false, set);
    expect(hidden.label).toBe("Show speaker notes");
    hidden.onSelect();
    expect(set).toHaveBeenLastCalledWith(true);
  });
});
