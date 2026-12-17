// SPDX-License-Identifier: Apache-2.0
// contentEditable, autosave, and the unconditional strip on entry (SPEC §6a).

import { useCallback, useEffect, useRef, useState } from "react";
import {
  assertNoDecoration,
  clearHighlights,
  removeHighlightStyles,
  serializeCleanHtml,
  restoreEditingBodyAttributes,
  type EditingBodyAttributes,
} from "../annotation/highlighter";
import {
  clearGeneratedContainers,
  markGeneratedContainers,
} from "../wysiwyg/placeholders";
import { isSectionState, noteNewSections } from "../annotation/authoredOpen";
import { clearSourceLabel, markSourceLabel } from "../wysiwyg/sourceLabel";
import { rewriteLegacyFontTags } from "../wysiwyg/EditToolbar";
import { refusesListeners } from "./frameWatch";
import { HL_SELECTOR, OWN_ATTR, OWN_SELECTOR } from "../brand/dom";
import { StaleVersionError, saveDraft } from "../edit";
import { ConflictError } from "../api";
import type { CausalStamp } from "../crdt/causal";
import type { FrameMode } from "./frameMode";

export type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 1000;
const DONE_TIMEOUT_MS = 30_000;

/** How long typing that never pauses that long may go unsaved. */
const AUTOSAVE_LIMIT_MS = 5000;
/** How much sooner an editor may save after a co-editor did, so that those who saw the same save do not all save together. */
const AUTOSAVE_SPREAD_MS = 2000;

/**
 * Did the server turn a save away only because somebody else's edits have not reached this editor yet (`lib/draft.ts`)? They will
 * merge, and the save goes through then. A replaced draft or session is refused with a reason to reload, and is not this.
 */
function stillArriving(e: unknown): boolean {
  return e instanceof ConflictError && e.detail.draftChanged === true && e.detail.reloadRequired !== true && e.detail.liveReset !== true;
}

/**
 * LEG 3 of the four: the UNCONDITIONAL strip on editor entry, plus an assertion.
 *
 * This is the leg that covers the case the other two miss. The iframe does NOT
 * always remount when edit mode starts: for a document that was already
 * sandboxed, the src and the sandbox attribute are both unchanged, so React
 * reuses the element and the editor attaches to the EXACT Document the
 * annotation layer just decorated.
 *
 * So this hook strips first, always, whether or not it believes anything is
 * there — and then asserts, in development, that nothing survived. That turns
 * the invariant from a comment into a crash while somebody is writing the code
 * rather than a corrupted document six months later.
 */
export function useInlineEditor(options: {
  mode: FrameMode;
  doc: Document | null;
  epoch: number;
  docId: string;
  ready?: boolean;
  causalStamp?: () => CausalStamp | null;
  flushShared?: () => Promise<void>;
  authoredAssets: React.MutableRefObject<Map<string, number> | null>;
  onStale: (currentVersion?: string) => void;
  /**
   * The editing host is bound to the shared document (useSharedDocument), so
   * an edit typed here is reported by the binding, through `markChanged`, and
   * a peer's edit applied to this host is not this person's to save.
   */
  sharedBound?: boolean;
  /**
   * Where a save goes when it is not the document's draft. The source-file
   * editor (components/SourceEditor.tsx) saves one file as a new version, so
   * it saves only when its editor presses Save: nothing is saved as they
   * type, and a save is one snapshot, never a loop of them (SPEC §25, §26).
   */
  saveTo?: (html: string) => Promise<void>;
  /**
   * What to label the page's leading settings block with while it is edited,
   * "Tokens" or "Voice settings": one stylesheet of ours, added after the
   * strip and taken away with the editing host, like the placeholders.
   */
  sourceLabel?: string;
  /**
   * The page is Markdown rendered, a Markdown document or a source file, and
   * goes back to Markdown when it is saved. Enter then makes a paragraph:
   * Chrome's own separator is a <div>, which the server's serializer keeps
   * as the author's raw HTML, so a line typed after a heading reached the
   * saved Markdown as a literal <div>. A setting of the frame's document, not
   * a node or an attribute, so nothing reaches the bytes.
   */
  markdown?: boolean;
}) {
  const { mode, doc, epoch, docId, authoredAssets, onStale, ready = true } = options;
  const sharedBound = useRef(false);
  sharedBound.current = options.sharedBound === true;
  // There is no longer a state in which somebody may open the editor and not
  // type in it: edits merge (SPEC §6b), so the mode is the whole condition.
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const causalStampRef = useRef(options.causalStamp);
  causalStampRef.current = options.causalStamp;
  const flushSharedRef = useRef(options.flushShared);
  flushSharedRef.current = options.flushShared;
  // Held in refs, as every callback prop here is (see onStaleRef below).
  const saveToRef = useRef(options.saveTo);
  saveToRef.current = options.saveTo;
  const sourceLabelRef = useRef(options.sourceLabel);
  sourceLabelRef.current = options.sourceLabel;
  const markdownRef = useRef(options.markdown);
  markdownRef.current = options.markdown;
  const changedRef = useRef<(() => void) | null>(null);
  const editing = mode.kind === "editing";
  const baseVersion = mode.kind === "editing" ? mode.baseVersion : null;

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reloadRequired, setReloadRequired] = useState(false);
  /**
   * A commit is REFUSED when the last draft save failed. Publishing anyway
   * would promote the PREVIOUS draft bytes as a new version while reporting
   * success — the worst outcome available, because it looks like it worked.
   */
  const lastSaveFailed = useRef(false);
  /**
   * An edit this browser made that no save has taken yet. Leaving the editor
   * saves only when this is set: a save with nothing in it still creates a
   * draft, and a draft is what every editor then reads instead of the
   * published version — so merely opening the editor and closing it again
   * used to put a document into that state with nothing changed.
   */
  const unsaved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Running from the first edit no save has taken, whatever is typed after it: `timer` starts again at every key. */
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The last save was refused for good: only a reload helps, so nothing more is sent from under the typing. */
  const refused = useRef(false);
  const bodyAttributes = useRef<EditingBodyAttributes | undefined>(undefined);
  const session = useRef(0);
  const writeSession = useRef<{ liveEpoch: string; draftRevision?: string }>({ liveEpoch: "initial" });
  const inFlight = useRef<{ session: number; drain: boolean; promise: Promise<boolean> } | null>(null);

  /**
   * `onStale` is held in a ref so it cannot destabilise `flush`.
   *
   * DocViewer passes an inline arrow, so it has a new identity on every render.
   * As a dependency it rebuilt `flush`, which rebuilt the setup effect below,
   * whose CLEANUP removes `contenteditable` — and in edit mode this component
   * re-renders constantly (presence, the lock, save state). The editing host
   * was therefore being torn down and recreated faster than anybody could
   * type: keydown fired, the browser never got to perform the insertion, and
   * `beforeinput` never fired at all. Typing silently did nothing.
   *
   * This is the SECOND time this exact shape has bitten here — `onSelect` did
   * it to useAnnotationLayer — so the rule is worth stating: in these hooks, a
   * callback prop is held in a ref and never becomes a dependency.
   */
  const onStaleRef = useRef(onStale);
  onStaleRef.current = onStale;

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    if (limit.current) clearTimeout(limit.current);
    timer.current = null;
    limit.current = null;
  };

  /**
   * One ordered save. `drain` waits until this session's latest edit is durable, saving again for what was typed meanwhile. Without
   * it, one snapshot is saved from under typing that goes on: draining would save again and again for as long as the typing lasts.
   */
  const save = useCallback(async (drain: boolean): Promise<boolean> => {
    if (!doc || mode.kind !== "editing" || !readyRef.current) return false;
    const currentSession = session.current;
    if (inFlight.current?.session === currentSession) {
      if (drain) inFlight.current.drain = true;
      return inFlight.current.promise;
    }
    const flight = { session: currentSession, drain, promise: Promise.resolve(false) };
    const run = async (): Promise<boolean> => {
      do {
        if (session.current !== currentSession) return false;
        // An input may arm the timers while the previous snapshot is saving.
        // This ordered save owns that edit now; neither may save it again.
        clearTimers();
        setSaveState("saving");
        unsaved.current = false;
        try {
          // Flush queued DOM mutations before taking both history and HTML in
          // the same synchronous turn: the stamp must describe these bytes.
          const causal = causalStampRef.current?.() ?? undefined;
          const html = serializeCleanHtml(doc, {
            authoredAssets: authoredAssets.current ?? undefined,
            authoredBodyAttributes: bodyAttributes.current,
          });
          const saveTo = saveToRef.current;
          if (saveTo) {
            await saveTo(html);
            if (session.current !== currentSession) return false;
          } else {
            const saved = await saveDraft(docId, mode.baseVersion, html, { ...writeSession.current, ...(causal ? { causal } : {}) });
            if (session.current !== currentSession) return false;
            if (saved.draftRevision) writeSession.current.draftRevision = saved.draftRevision;
            if (saved.liveEpoch) writeSession.current.liveEpoch = saved.liveEpoch;
          }
          lastSaveFailed.current = false;
          refused.current = false;
          setSaveError(null);
          setReloadRequired(false);
        } catch (e) {
          if (session.current !== currentSession) return false;
          unsaved.current = true;
          // Nobody asked for this save and nothing is wrong: it is made again with the next pause, or the next limit.
          if (!flight.drain && stillArriving(e)) {
            armRef.current();
            setSaveState("dirty");
            return false;
          }
          lastSaveFailed.current = true;
          setSaveState("error");
          if (e instanceof StaleVersionError) onStaleRef.current(e.currentVersion);
          setSaveError((e as Error).message);
          refused.current = e instanceof StaleVersionError || (e instanceof ConflictError && (e.detail.reloadRequired === true || e.detail.liveReset === true));
          setReloadRequired(refused.current);
          return false;
        }
        // A file saved by hand is one snapshot: what was typed during it waits for the next Save.
      } while (unsaved.current && flight.drain && !saveToRef.current);
      setSaveState(unsaved.current ? "dirty" : "saved");
      return true;
    };
    // Every caller (autosave, Done, publish) joins one ordered save. A later
    // snapshot cannot arrive before an older request and then be overwritten.
    flight.promise = run().finally(() => {
      if (inFlight.current === flight) inFlight.current = null;
    });
    inFlight.current = flight;
    return flight.promise;
  }, [doc, mode, docId, authoredAssets]);

  /** Save in order and wait until this session's latest edit is durable. */
  const flush = useCallback(() => save(true), [save]);

  /** Held in refs for the same reason, so the effect and the timers can close over them safely. */
  const saveRef = useRef(save);
  saveRef.current = save;

  /** Start whichever timer an unsaved edit is missing. Saved by hand, the source-file editor has none: every save of it is a version. */
  const arm = (wait = AUTOSAVE_LIMIT_MS) => {
    if (saveToRef.current) return;
    timer.current ??= setTimeout(() => { timer.current = null; void saveRef.current(true); }, AUTOSAVE_MS);
    if (!refused.current) limit.current ??= setTimeout(() => { limit.current = null; void saveRef.current(false); }, wait);
  };
  const armRef = useRef(arm);
  armRef.current = arm;

  useEffect(() => {
    if (!editing || !doc) return;
    session.current += 1;
    writeSession.current = mode.kind === "editing" ? { liveEpoch: mode.liveEpoch ?? "initial", ...(mode.draftRevision ? { draftRevision: mode.draftRevision } : {}) } : { liveEpoch: "initial" };
    unsaved.current = false;
    lastSaveFailed.current = false;
    refused.current = false;
    setSaveState("idle");
    setSaveError(null);
    setReloadRequired(false);

    // Strip FIRST, unconditionally, before contentEditable is set. Anything
    // still here would be serialized into the next version.
    clearHighlights(doc);
    removeHighlightStyles(doc);
    assertNoDecoration(doc, "edit mode");

    const body = doc.body;
    if (!body) return;
    // Retain both absence and authored values outside the DOM: the editor's
    // temporary overrides must not become content or erase author intent.
    const authored: EditingBodyAttributes = {
      contenteditable: body.getAttribute("contenteditable"),
      spellcheck: body.getAttribute("spellcheck"),
    };
    bodyAttributes.current = authored;
    body.setAttribute("contenteditable", readyRef.current ? "true" : "false");
    body.setAttribute("spellcheck", "true");
    markGeneratedContainers(doc);
    if (sourceLabelRef.current) markSourceLabel(doc, sourceLabelRef.current);
    if (markdownRef.current) paragraphsOnEnter(doc);
    // A shared-document join can adopt the body after this effect ran. Keep
    // local hints in step with those children; attribute-only decoration never
    // triggers this observer or enters the CRDT's wire representation.
    const MO = doc.defaultView?.MutationObserver ?? MutationObserver;
    const placeholders = new MO((records) => {
      for (const r of records) r.addedNodes.forEach(noteNewSections);
      markGeneratedContainers(doc);
    });
    placeholders.observe(body, { subtree: true, childList: true, characterData: true });

    const onInput = () => {
      // execCommand still emits <font size> in every engine. Normalizing on
      // input rather than on save keeps what the author sees and what gets
      // stored the same thing.
      rewriteLegacyFontTags(doc);
      unsaved.current = true;
      setSaveState("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      armRef.current();
    };
    // Descendants may carry their own authored contenteditable=true. A body
    // override alone cannot prevent their input while the shared host joins.
    const beforeInput = (event: Event) => { if (!readyRef.current) event.preventDefault(); };
    doc.addEventListener("beforeinput", beforeInput, true);
    changedRef.current = onInput;

    // Where the frame delivers no events (viewer/frameWatch.ts) there is no
    // `input`, and typing is seen instead: by the shared binding when there is
    // one (it calls `markChanged`), else by observing the body. A frame-realm
    // observer, because a cross-realm one observes nothing; our own
    // decoration, and the attributes this effect itself sets, are not an edit.
    const watched = refusesListeners(doc);
    const observer = watched
      ? new MO((records) => {
          if (sharedBound.current || !readyRef.current) return;
          if (records.some(isAuthorsChange)) onInput();
        })
      : null;
    observer?.observe(body, { subtree: true, childList: true, characterData: true, attributes: true });
    if (!watched) doc.addEventListener("input", onInput);

    return () => {
      session.current += 1;
      observer?.disconnect();
      doc.removeEventListener("input", onInput);
      changedRef.current = null;
      doc.removeEventListener("beforeinput", beforeInput, true);
      clearTimers();
      placeholders.disconnect();
      clearGeneratedContainers(doc);
      clearSourceLabel(doc);
      restoreEditingBodyAttributes(body, authored);
      bodyAttributes.current = undefined;
    };
    // NOT `flush`. Depending on it would reintroduce exactly the tear-down
    // described above the ref declaration, one indirection further away.
  }, [editing, doc, epoch, baseVersion]);

  useEffect(() => {
    if (editing && doc?.body) doc.body.setAttribute("contenteditable", ready ? "true" : "false");
  }, [editing, doc, epoch, ready]);

  return {
    saveState,
    saveError,
    reloadRequired,
    markChanged: useCallback(() => changedRef.current?.(), []),
    /**
     * A co-editor whose edits merge with these saved the draft, which therefore holds these too. The limit starts again, so that a
     * document several people type in is saved about as often as one, not once for each of them.
     */
    coEditorSaved: useCallback(() => {
      if (!limit.current) return;
      clearTimeout(limit.current);
      limit.current = null;
      armRef.current(AUTOSAVE_LIMIT_MS - Math.random() * AUTOSAVE_SPREAD_MS);
    }, []),
    /**
     * Save now, changed or not: before a commit, which publishes the draft's
     * bytes. Resolves false when the save failed, which a commit must heed:
     * it would otherwise publish the PREVIOUS draft and call it done.
     */
    flushNow: flush,
    /** Save first, then deliver queued shared updates before the connection is torn down. */
    flushUnsaved: useCallback(async () => {
      let expired = false;
      const currentSession = session.current;
      const attempt = async () => {
        do {
          if (unsaved.current || inFlight.current?.session === currentSession) {
            if (!(await flush())) return false;
          }
          if (expired || session.current !== currentSession) return false;
          try {
            await flushSharedRef.current?.();
            if (expired || session.current !== currentSession) return false;
            setSaveError(null);
            setSaveState("saved");
          } catch (error) {
            if (expired || session.current !== currentSession) return false;
            setSaveError((error as Error).message);
            setSaveState("error");
            return false;
          }
          // Remote updates can arrive while the local queue drains. Save that
          // merged snapshot too before cleanup cancels its autosave timer.
        } while (unsaved.current);
        return true;
      };
      let timeout: ReturnType<typeof setTimeout>;
      // A perpetually changing peer can keep the durable save drain busy too.
      // Stop waiting without aborting an already-started save or losing DOM.
      const bounded = new Promise<boolean>((resolve) => {
        timeout = setTimeout(() => {
          expired = true;
          if (session.current === currentSession) {
            setSaveError("Your changes are still being saved or shared. Keep this editor open and try Done again.");
            setSaveState("error");
          }
          resolve(false);
        }, DONE_TIMEOUT_MS);
      });
      return Promise.race([attempt(), bounded]).finally(() => clearTimeout(timeout));
    }, [flush]),
    /** True when the last save failed: a commit must not proceed. */
    saveFailed: () => lastSaveFailed.current,
    /**
     * The page as a save would send it, without saving it: for the source
     * editor's Preview of an unsaved edit. Null when not editing.
     */
    serialize: useCallback(
      (): string | null =>
        doc && editing
          ? serializeCleanHtml(doc, { authoredAssets: authoredAssets.current ?? undefined, authoredBodyAttributes: bodyAttributes.current })
          : null,
      [doc, editing, authoredAssets],
    ),
  };
}

/** Attributes this app sets on the editing host or its decoration, never the author's edit. */
const OWN_ATTRS = new Set(["contenteditable", "spellcheck", "tabindex"]);

/** By node type: a node from the frame is an Element of the frame's realm, not this one's. */
function isElement(node: Node | null | undefined): node is Element {
  return node?.nodeType === 1;
}

/** Is `node`, or something it sits in, this app's own decoration? */
function isDecorationNode(node: Node | null): boolean {
  const el = isElement(node) ? node : node?.parentElement ?? null;
  return el?.closest(`${OWN_SELECTOR}, ${HL_SELECTOR}`) != null;
}

/** Did this mutation change what the author wrote, as opposed to what this app drew over it? */
function isAuthorsChange(record: MutationRecord): boolean {
  if (isDecorationNode(record.target)) return false;
  if (record.type === "attributes") {
    const name = record.attributeName ?? "";
    return !OWN_ATTRS.has(name) && !name.startsWith(OWN_ATTR) && !isSectionState(record.target as Element, name);
  }
  if (record.type === "characterData") return true;
  const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return nodes.length === 0 || nodes.some((n) => !(isElement(n) && isDecorationNode(n)));
}

/** Enter makes a <p>, as Markdown's paragraphs are, where the engine supports saying so. */
function paragraphsOnEnter(doc: Document): void {
  try {
    doc.execCommand?.("defaultParagraphSeparator", false, "p");
  } catch {
    // An engine without the command keeps its own separator; the page is still editable.
  }
}
