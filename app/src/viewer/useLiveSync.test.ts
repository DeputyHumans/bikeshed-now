// SPDX-License-Identifier: Apache-2.0
// A newer version is news only to a reader who is not looking at it (SPEC §6b, §16).

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DocMeta } from "../types";

import { useLiveSync } from "./useLiveSync";

// Only `currentVersion` and `draft` are read; the rest is whatever Firestore
// would carry.
function meta(currentVersion: string): DocMeta {
  return { docId: "doc-a", currentVersion } as DocMeta;
}

function mount(initial: { meta: DocMeta; shownVersion: string }) {
  return renderHook(
    ({ meta, shownVersion }) =>
      useLiveSync({
        meta,
        shownVersion,
        emailLower: "reader@example.com",
        isEditing: false,
        showsDraft: false,
        onPeerSavedDraft: () => {},
      }),
    { initialProps: initial },
  );
}

describe("useLiveSync: a newer version", () => {
  it("is never the version the document opened at", () => {
    const { result } = mount({ meta: meta("v3"), shownVersion: "v3" });

    expect(result.current.newVersion).toBeNull();
  });

  it("is announced to a reader pinned to an older one", () => {
    const { result, rerender } = mount({ meta: meta("v3"), shownVersion: "v3" });

    rerender({ meta: meta("v4"), shownVersion: "v3" });

    expect(result.current.newVersion).toBe("v4");
  });

  it("is not announced when the viewer is already showing it", () => {
    // The reader's own commit, or a peer's publish to a reader with no version
    // pinned: the frame follows `currentVersion` in the same render the
    // snapshot lands, so "Open v4 / Stay here" would offer a choice that has
    // already been made.
    const { result, rerender } = mount({ meta: meta("v3"), shownVersion: "v3" });

    rerender({ meta: meta("v4"), shownVersion: "v4" });

    expect(result.current.newVersion).toBeNull();
  });

  it("clears by itself once the reader opens it", () => {
    const { result, rerender } = mount({ meta: meta("v3"), shownVersion: "v3" });
    rerender({ meta: meta("v4"), shownVersion: "v3" });
    expect(result.current.newVersion).toBe("v4");

    // "Open v4" navigates to the unpinned URL, and the viewer follows.
    rerender({ meta: meta("v4"), shownVersion: "v4" });

    expect(result.current.newVersion).toBeNull();
  });

  it("stays dismissed", () => {
    const { result, rerender } = mount({ meta: meta("v3"), shownVersion: "v3" });
    rerender({ meta: meta("v4"), shownVersion: "v3" });

    act(() => result.current.dismissNewVersion());
    rerender({ meta: meta("v4"), shownVersion: "v3" });

    expect(result.current.newVersion).toBeNull();
  });
});

describe("useLiveSync: a peer saves the draft", () => {
  const saved = (at: number): DocMeta =>
    ({ docId: "doc-a", currentVersion: "v3", draft: { updatedAt: { toMillis: () => at }, updatedByEmail: "peer@example.com" } }) as unknown as DocMeta;

  function reader(showsDraft: boolean, hold = false) {
    const reloads: number[] = [];
    const view = renderHook(
      ({ meta, hold }) =>
        useLiveSync({
          meta,
          shownVersion: "v3",
          emailLower: "reader@example.com",
          isEditing: false,
          showsDraft,
          hold,
          onPeerSavedDraft: () => reloads.push(1),
        }),
      { initialProps: { meta: saved(1), hold } },
    );
    return { view, reloads };
  }

  it("leaves a reader of the published version alone", () => {
    // Their frame shows a version, which a draft save does not change. It was
    // reloaded on every autosave, about once a second while somebody typed,
    // and each reload threw away an open suggestion form or selection.
    const { view, reloads } = reader(false);
    view.rerender({ meta: saved(2), hold: false });
    view.rerender({ meta: saved(3), hold: false });
    expect(reloads).toEqual([]);
  });

  it("brings a reader of the draft up to date, but not with the save it just loaded", () => {
    const { view, reloads } = reader(true);
    expect(reloads).toEqual([]);
    view.rerender({ meta: saved(2), hold: false });
    expect(reloads).toEqual([1]);
  });

  it("waits while the reader is writing a suggestion or a comment, then catches up once", () => {
    const { view, reloads } = reader(true, true);
    view.rerender({ meta: saved(2), hold: true });
    view.rerender({ meta: saved(3), hold: true });
    expect(reloads).toEqual([]);
    view.rerender({ meta: saved(3), hold: false });
    expect(reloads).toEqual([1]);
  });
});


describe("useLiveSync: render-level announcements", () => {
  it("never renders the previous announcement while following a second new version", () => {
    const announcements: Array<string | null> = [];
    const view = renderHook(({ version }) => {
      const live = useLiveSync({ meta: meta(version), shownVersion: version, emailLower: "reader@example.com", isEditing: false, showsDraft: false, onPeerSavedDraft: () => {} });
      announcements.push(live.newVersion);
      return live;
    }, { initialProps: { version: "v1" } });
    view.rerender({ version: "v2" });
    view.rerender({ version: "v3" });
    expect(announcements.filter((value) => value !== null)).toEqual([]);
  });

  it("live co-editor autosaves do not offer conflicting copies, while an outside save still does", () => {
    const saved = (at: number, email: string) => ({ ...meta("v1"), draft: { updatedAt: { toMillis: () => at }, updatedByEmail: email } }) as unknown as DocMeta;
    const view = renderHook(({ document }) => useLiveSync({
      meta: document, shownVersion: "v1", emailLower: "reader@example.com", isEditing: true,
      showsDraft: false, liveEditorEmails: ["peer@example.com"], onPeerSavedDraft: () => {},
    }), { initialProps: { document: meta("v1") } });
    view.rerender({ document: saved(1, "peer@example.com") });
    expect(view.result.current.conflict).toBeNull();
    view.rerender({ document: saved(2, "outside@example.com") });
    expect(view.result.current.conflict).toEqual({ byEmail: "outside@example.com" });
  });

  it("tells an editor of a live co-editor's save, once each, and of no other", () => {
    const saved = (at: number, email: string) => ({ ...meta("v1"), draft: { updatedAt: { toMillis: () => at }, updatedByEmail: email } }) as unknown as DocMeta;
    const told: number[] = [];
    const onCoEditorSaved = () => { told.push(told.length + 1); };
    const reload = () => {};
    const live = ["peer@example.com"];
    const view = renderHook(({ document, isEditing }) => useLiveSync({
      meta: document, shownVersion: "v1", emailLower: "reader@example.com", isEditing,
      showsDraft: false, liveEditorEmails: live, onPeerSavedDraft: reload, onCoEditorSaved,
    }), { initialProps: { document: meta("v1"), isEditing: true } });
    view.rerender({ document: saved(1, "peer@example.com"), isEditing: true });
    expect(told).toEqual([1]);
    view.rerender({ document: saved(1, "peer@example.com"), isEditing: true });
    view.rerender({ document: saved(2, "reader@example.com"), isEditing: true });
    view.rerender({ document: saved(3, "outside@example.com"), isEditing: true });
    view.rerender({ document: saved(4, "peer@example.com"), isEditing: false });
    expect(told, "the same save again, the reader's own, an outsider's, and one seen while only reading").toEqual([1]);
  });
});
