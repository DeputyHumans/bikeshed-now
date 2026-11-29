// SPDX-License-Identifier: Apache-2.0
// Design…: what a document or a template wears and why, any other design previewed on it, and Apply (SPEC §25).

import { useEffect, useRef, useState } from "react";

import { designAwareHandoff } from "../agent/handoff";
import { useSendToAgent } from "../agent/send";
import { previewDesign, refusalWords, restyle, type VersionResult } from "../designs";
import { detailsDesignLine, type Binding, type DesignRef } from "../templates";
import type { SourceFormat } from "../types";
import { DesignChoices } from "./DesignChoices";
import { Modal } from "./Modal";
import { useCatalogue } from "./TemplateGallery";
import { useToast } from "./Toast";

/**
 * One dialog for a document and a template alike; on a template it changes
 * the design documents made from it start in. A design system has none: it is
 * always shown in itself. What it can be offered follows the server's rule
 * (`wearRefusal`, `lib/design/apply.ts`): a Markdown page any design or none,
 * an HTML page that links the design's stylesheet any design but not none,
 * and an HTML page that sets its own styles nothing, with the way to change
 * that. Apply is a restyle of the version on screen; the server decides, and
 * a refusal is said in words.
 */
export function DesignDialog({
  docId,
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
}: {
  docId: string;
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
}) {
  const toast = useToast();
  const send = useSendToAgent();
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
  const [preview, setPreview] = useState<{ key: string; html?: string; error?: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  const chosenKey = chosen === undefined ? null : chosen?.id ?? "none";
  useEffect(() => {
    if (!choosing || chosenKey === null) return;
    let live = true;
    previewDesign(docId, chosenKey === "none" ? null : chosenKey, linkKey).then(
      (got) => live && setPreview({ key: chosenKey, html: got.html }),
      (e) => live && setPreview({ key: chosenKey, error: refusalWords(e, "restyle") }),
    );
    return () => {
      live = false;
    };
  }, [choosing, chosenKey, docId, linkKey]);
  const shown = preview && preview.key === chosenKey ? preview : null;

  // Nothing to change: the design it already wears, at the version it wears.
  const unchanged =
    binding !== undefined &&
    chosen !== undefined &&
    (chosen ? chosen.id === current?.id && !binding?.outOfDate : !binding && format === "markdown");

  const apply = async () => {
    if (chosen === undefined) return;
    setBusy(true);
    setRefused(null);
    try {
      const result = await restyle({ docId, baseVersion, design: chosen ? chosen.id : null, note: note.trim() || undefined, k: linkKey });
      toast.show(
        result.deduped
          ? "Nothing changed: it already wears that design."
          : chosen
            ? `Published ${result.versionId} in ${result.design?.title ?? chosen.title}.`
            : `Published ${result.versionId} without a design.`,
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
        ? `${detailsDesignLine(binding)}${binding.outOfDate && binding.available ? " · updated since" : ""}`
        : wearsDesign && format === "html"
          ? "No design chosen yet"
          : "No design";

  return (
    <Modal
      title={`Design of “${title}”`}
      wide
      onClose={onClose}
      footer={
        choosing ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || chosen === undefined || unchanged || held !== null}
              aria-busy={busy}
              onClick={() => void apply()}
            >
              Apply
            </button>
            {held ? (
              <span className="field-hint">You can restyle it {held}.</span>
            ) : unchanged ? (
              <span className="field-hint">{chosen ? "It already wears this design." : "It wears no design now."}</span>
            ) : null}
          </>
        ) : undefined
      }
    >
      <p className="design-now">
        <span className="field-label">Now</span> <span data-testid="design-now">{wears}</span>
      </p>

      {selfStyled ? (
        <div className="design-self-styled">
          <p>This page sets its own styles.</p>
          <p className="field-hint">A design can dress it once the page is styled only through a design's custom properties. Your agent can do that and keep every word.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              send(designAwareHandoff({ origin: window.location.origin, item: { id: docId, title, kind, version: baseVersion, linkKey } }));
              onClose();
            }}
          >
            Have your agent make it design-aware
          </button>
        </div>
      ) : unpublished ? (
        <p className="field-hint">You can change its design once it's published.</p>
      ) : (
        <>
          <div className="use-preview">
            {shown?.html ? (
              <iframe className="use-preview-frame" title={`Preview of ${title}`} sandbox="allow-same-origin" tabIndex={-1} srcDoc={shown.html} />
            ) : shown?.error ? (
              <p className="design-preview-note">{shown.error}</p>
            ) : chosen === undefined ? (
              <p className="design-preview-note">Choose a design to see it here.</p>
            ) : (
              <span className="skeleton use-preview-skeleton" aria-hidden="true" />
            )}
          </div>
          {kind === "template" ? <p className="field-hint">Documents already made from it don't change.</p> : null}
          {runsScripts ? <p className="field-hint">Applying it stops its scripts until someone trusts it again.</p> : null}
          <DesignChoices
            catalogue={catalogue}
            value={chosen}
            folder={folder}
            noneLabel={format === "markdown" ? "No design" : undefined}
            onChoose={(next) => {
              setChosen(next);
              setRefused(null);
            }}
          />
          <div className="field" style={{ marginTop: "var(--s-3)" }}>
            <label className="field-label" htmlFor="design-note">
              Note
            </label>
            <input
              id="design-note"
              className="input"
              value={note}
              maxLength={200}
              placeholder="What changed, in one line (optional)"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {refused ? (
            <p className="banner banner-warn" role="alert">
              {refused}
            </p>
          ) : null}
        </>
      )}
    </Modal>
  );
}
