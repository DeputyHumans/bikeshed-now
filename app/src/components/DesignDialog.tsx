// SPDX-License-Identifier: Apache-2.0
// Design…: what a document or a template wears, any other design previewed on the whole page, and one button that says what it will do (SPEC §25).

import { useEffect, useRef, useState } from "react";

import { designAwareHandoff } from "../agent/handoff";
import { AgentButton } from "../agent/AgentButton";
import { previewDesign, refusalWords, restyle, swapDesignStylesheet, type VersionResult } from "../designs";
import { catalogueItems, detailsDesignLine, type Binding, type DesignRef } from "../templates";
import { THUMB_STAGE } from "../thumbs";
import type { SourceFormat } from "../types";
import { DesignPicker } from "./DesignPicker";
import { Modal } from "./Modal";
import { useCatalogue } from "./TemplateGallery";
import { useToast } from "./Toast";

/** The version a restyle of `base` makes, in the words a person reads: v4 makes v5. */
function nextVersion(base: string): string {
  const n = /^v(\d+)$/.exec(base);
  return n ? `v${Number(n[1]) + 1}` : "a new version";
}

/** An element's content box, kept as it is resized. Without a ResizeObserver, measured once. */
function useBox(el: HTMLElement | null): { width: number; height: number } {
  const [box, setBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!el) return;
    if (typeof ResizeObserver === "undefined") {
      setBox({ width: el.clientWidth, height: el.clientHeight });
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setBox({ width: rect.width, height: rect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return box;
}

/**
 * The page, laid out at the stage's width every preview uses (`THUMB_STAGE`)
 * and scaled down to its column, so its whole width shows however narrow the
 * column is: a page cropped at its side is not the page. Never scaled up.
 * `src` shows a page as it is served, where no design can dress it.
 */
export function Stage({
  title,
  html,
  src,
  error,
  waiting,
  hint = "Choose a design to see it here.",
}: {
  title: string;
  html?: string;
  src?: string;
  error?: string;
  waiting: boolean;
  /** What it says while nothing is chosen. */
  hint?: string;
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const box = useBox(el);
  const scale = box.width > 0 ? Math.min(1, box.width / THUMB_STAGE.width) : null;
  const fit = scale ? { width: `${THUMB_STAGE.width}px`, height: `${box.height / scale}px`, transform: `scale(${scale})` } : undefined;
  return (
    <div ref={setEl} className="design-stage">
      {html ? (
        <iframe className="design-stage-frame" title={`Preview of ${title}`} sandbox="allow-same-origin" tabIndex={-1} srcDoc={html} style={fit} />
      ) : src ? (
        <iframe className="design-stage-frame" title={`Preview of ${title}`} sandbox="allow-same-origin" tabIndex={-1} src={src} style={fit} />
      ) : error ? (
        <p className="design-preview-note">{error}</p>
      ) : waiting ? (
        <p className="design-preview-note">{hint}</p>
      ) : (
        <span className="skeleton use-preview-skeleton" aria-hidden="true" />
      )}
    </div>
  );
}

/**
 * One dialog for a document and a template alike; on a template it changes
 * the design documents made from it start in. A design system has none: it is
 * always shown in itself. What it can be offered follows the server's rule
 * (`wearRefusal`, `lib/design/apply.ts`): a Markdown page any design or none,
 * an HTML page that links the design's stylesheet any design but not none,
 * and an HTML page that sets its own styles nothing, with the way to change
 * that. It opens on what it wears, marked; a card previews a design on the
 * whole page, and the one button says what it will do and, under it, what
 * that does. Using one is a restyle of the version on screen; the server
 * decides, and a refusal is said in words.
 */
export function DesignDialog({
  docId,
  address,
  title,
  kind,
  format,
  wearsDesign,
  baseVersion,
  linkKey,
  unpublished,
  binding,
  folder,
  held,
  runsScripts = false,
  initial,
  onClose,
  onApplied,
  onShowReview,
}: {
  docId: string;
  /** Its address now, for the link an agent is sent; absent means its id. */
  address?: string;
  title: string;
  kind: "document" | "template";
  format: SourceFormat;
  /** The page on screen links `_design/design.css`. */
  wearsDesign: boolean;
  /** The version on screen, which a restyle is made from. */
  baseVersion: string;
  linkKey?: string;
  /** A template's copy before its first publish, which takes no restyle (SPEC §26). */
  unpublished: boolean;
  /** What it wears and why, from `op: "binding"`: null when it wears none, undefined until that is known. */
  binding: Binding["design"] | null | undefined;
  /** The design its folder carries or inherits. */
  folder: DesignRef | null;
  /** What a review holds back, in the words after "after the review:", when it does. */
  held: string | null;
  /** Its scripts run for its readers: a new version stops them until someone trusts it again (SPEC §6c). */
  runsScripts?: boolean;
  /** The design to start on: the out-of-date chip's. */
  initial?: DesignRef;
  onClose: () => void;
  onApplied: (result: VersionResult) => void;
  /** Where the open threads a review holds it back with are read. */
  onShowReview?: () => void;
}) {
  const toast = useToast();
  const selfStyled = format === "html" && !wearsDesign;
  const choosing = !selfStyled && !unpublished;
  const catalogue = useCatalogue(choosing ? "designs" : null);
  const current: DesignRef | null = binding?.available ? { id: binding.id, title: binding.title } : null;
  // Where it starts: the chip's design, else what it wears now, once that is
  // known; nowhere, for a design that is gone or a page that wears none it chose.
  const startOn = (): DesignRef | null | undefined =>
    initial ?? (binding === undefined ? undefined : (current ?? (format === "markdown" && !binding ? null : undefined)));
  const [chosen, setChosen] = useState<DesignRef | null | undefined>(startOn);
  const started = useRef(chosen !== undefined || binding !== undefined);
  useEffect(() => {
    if (started.current || binding === undefined) return;
    started.current = true;
    setChosen(startOn());
    // Once, when what it wears is first known: a later answer is not a reason to move the person's choice.
  }, [binding]);
  // What the page looks like in each design asked for, kept for the dialog's life: going back is instant.
  const previews = useRef(new Map<string, { html?: string; error?: string }>());
  const asked = useRef(new Set<string>());
  const [, drew] = useState(0);
  // A card the pointer is over is previewed without being chosen; undefined when none is.
  const [hovered, setHovered] = useState<DesignRef | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const [noting, setNoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  const chosenKey = chosen === undefined ? null : chosen?.id ?? "none";
  const showKey = hovered !== undefined ? (hovered?.id ?? "none") : chosenKey;
  useEffect(() => {
    if (!choosing || showKey === null || previews.current.has(showKey) || asked.current.has(showKey)) return;
    // A design the list knows the version of is drawn from any page already in hand, its stylesheet swapped.
    const version = showKey === "none" ? null : catalogue ? catalogueItems(catalogue).find((i) => i.id === showKey)?.version : null;
    if (version) {
      for (const [key, got] of previews.current) {
        const swapped = key !== "none" && got.html ? swapDesignStylesheet(got.html, showKey, version) : null;
        if (swapped) {
          previews.current.set(showKey, { html: swapped });
          drew((n) => n + 1);
          return;
        }
      }
    }
    asked.current.add(showKey);
    previewDesign(docId, showKey === "none" ? null : showKey, linkKey).then(
      (got) => {
        previews.current.set(showKey, { html: got.html });
        drew((n) => n + 1);
      },
      (e) => {
        previews.current.set(showKey, { error: refusalWords(e, "restyle") });
        drew((n) => n + 1);
      },
    );
  }, [choosing, showKey, docId, linkKey, catalogue]);
  const shown = showKey === null ? null : (previews.current.get(showKey) ?? null);

  // Nothing to change: the design it already wears, at the version it wears.
  const unchanged =
    binding !== undefined &&
    chosen !== undefined &&
    (chosen ? chosen.id === current?.id && !binding?.outOfDate : !binding && format === "markdown");
  const updating = Boolean(chosen && current && chosen.id === current.id && binding?.outOfDate);
  const blocked = busy || chosen === undefined || unchanged || held !== null;

  const apply = async () => {
    if (chosen === undefined || blocked) return;
    setBusy(true);
    setRefused(null);
    try {
      const result = await restyle({ docId, baseVersion, design: chosen ? chosen.id : null, note: note.trim() || undefined, k: linkKey });
      // Undo puts back what it wore, as a version of its own: history is never rewritten (§4).
      const before = binding === undefined ? undefined : binding?.available ? { id: binding.id, title: binding.title } : binding ? undefined : format === "markdown" ? null : undefined;
      const undo =
        result.deduped || before === undefined
          ? undefined
          : {
              label: "Undo",
              onSelect: () => {
                restyle({ docId, baseVersion: result.versionId, design: before ? before.id : null, k: linkKey }).then(
                  (back) => {
                    toast.show(before ? `Back in ${before.title}, as ${back.versionId}.` : `Back to no design, as ${back.versionId}.`);
                    onApplied(back);
                  },
                  (e) => toast.error(refusalWords(e, "restyle")),
                );
              },
            };
      toast.show(
        result.deduped
          ? updating
            ? // A design's new version that changes nothing it wears, often only the design's own page: now recorded as worn (§25).
              `Up to date with ${result.design?.title ?? chosen!.title}: its latest version looks the same here, so no new version was made.`
            : "Nothing changed: it already wears that design."
          : chosen
            ? `Now wearing ${result.design?.title ?? chosen.title}, as ${result.versionId}.`
            : `Published ${result.versionId} without a design.`,
        undo,
      );
      onApplied(result);
    } catch (e) {
      setRefused(refusalWords(e, "restyle"));
    } finally {
      setBusy(false);
    }
  };

  const wears =
    binding === undefined
      ? "…"
      : binding
        ? detailsDesignLine(binding)
        : wearsDesign && format === "html"
          ? "No design chosen yet"
          : "No design";

  // What the one button will do, in its own words.
  const action =
    chosen === undefined ? "Choose a design" : unchanged ? "Current design" : updating ? `Update to ${chosen!.title}` : chosen ? `Use ${chosen.title}` : "Remove the design";

  if (!choosing) {
    return (
      <Modal title={`Design of “${title}”`} wide onClose={onClose}>
        <p className="design-now">
          <span className="field-label">Now</span> <span data-testid="design-now">{wears}</span>
        </p>
        {selfStyled ? (
          <div className="design-self-styled">
            <p>This page sets its own styles.</p>
            <p className="field-hint">A design can dress it once the page is styled only through a design's custom properties. Your agent can do that and keep every word.</p>
            <AgentButton
              className="btn btn-primary"
              handoff={{
                text: () => designAwareHandoff({ origin: window.location.origin, item: { id: docId, address, title, kind, version: baseVersion, linkKey } }),
                keyed: Boolean(linkKey),
              }}
              words={(name) => `Have ${name ?? "your agent"} make it design-aware`}
              onSent={onClose}
            />
          </div>
        ) : (
          <p className="field-hint">You can change its design once it's published.</p>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title={`Design of “${title}”`}
      wide
      className="modal-design"
      onClose={onClose}
      footer={
        <div className="design-foot">
          <button
            type="button"
            className="btn btn-primary"
            disabled={blocked}
            aria-busy={busy}
            aria-describedby="design-consequence"
            onClick={() => void apply()}
          >
            {action}
          </button>
          <p className="design-consequence" id="design-consequence">
            {held ? (
              <>
                <span>You can restyle it {held}.</span>
                {onShowReview ? (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={onShowReview}>
                    See the open threads
                  </button>
                ) : null}
              </>
            ) : chosen === undefined ? (
              <span>Choose a design to see it on this page.</span>
            ) : unchanged ? (
              <span>Choose another design to see it on this page.</span>
            ) : (
              <>
                <span>Publishes {nextVersion(baseVersion)}; its readers see the new look.</span>
                {kind === "template" ? <span> Documents already made from it don't change.</span> : null}
                {runsScripts ? <span> Its scripts stop until someone trusts it again.</span> : null}
              </>
            )}
          </p>
        </div>
      }
    >
      <Stage title={title} html={shown?.html} error={shown?.error} waiting={chosen === undefined} />
      <div className="design-side">
        <p className="design-now">
          <span className="field-label">Now</span> <span data-testid="design-now">{wears}</span>
        </p>
        <DesignPicker
          catalogue={catalogue}
          value={chosen}
          folder={folder}
          current={binding === undefined ? undefined : binding ? (current ?? undefined) : format === "markdown" ? null : undefined}
          updateAvailable={Boolean(binding?.outOfDate && binding.available)}
          none={format === "markdown" ? { label: "No design", description: "Bikeshed's own look for Markdown" } : null}
          onChoose={(next) => {
            setChosen(next);
            setHovered(undefined);
            setRefused(null);
          }}
          onPreview={(design) => setHovered(design === null ? undefined : design)}
          onSubmit={() => void apply()}
          focusSearch
        />
        {noting ? (
          <div className="field design-note">
            <label className="field-label" htmlFor="design-note">
              Note
            </label>
            <input
              id="design-note"
              className="input"
              value={note}
              maxLength={200}
              autoFocus
              placeholder="What changed, in one line (optional)"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        ) : (
          <button type="button" className="btn btn-quiet btn-sm design-note-toggle" aria-expanded={false} onClick={() => setNoting(true)}>
            Add a note
          </button>
        )}
        {refused ? (
          <p className="banner banner-warn" role="alert">
            {refused}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
