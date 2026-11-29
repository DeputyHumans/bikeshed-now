// SPDX-License-Identifier: Apache-2.0
// Export a section as PNG, or a diagram as SVG (SPEC §20).

import { useMemo, useState } from "react";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import {
  describeSvg,
  downloadArtboards,
  exportNodePng,
  exportSvg,
  listSvgs,
  type ExportBackground,
} from "../export/image";
import { scanArtboards, type Artboard } from "../viewer/artboards";
import { logEvent } from "../analytics";
import type { Marking } from "../types";

const BACKGROUNDS: { value: ExportBackground; label: string }[] = [
  { value: "transparent", label: "Transparent" },
  { value: "white", label: "White" },
  { value: "surface", label: "Page" },
];

export function ImageExportDialog({
  doc,
  title,
  version,
  user,
  marking,
  onClose,
}: {
  doc: Document | null;
  title: string;
  version: string;
  user: string;
  marking?: Marking;
  onClose: () => void;
}) {
  const toast = useToast();
  const [background, setBackground] = useState<ExportBackground>("white");
  const [scale, setScale] = useState(2);
  // The node being rendered, so its own PNG button is the one that spins.
  const [busy, setBusy] = useState<HTMLElement | SVGElement | null>(null);

  /**
   * Sections are the export unit, because they are also the ANCHOR unit: the
   * thing somebody wants to paste into a deck is the thing they were commenting
   * on. Both are "the nearest id-bearing element".
   */
  const sections = useMemo(
    () =>
      doc
        ? Array.from(doc.querySelectorAll<HTMLElement>("section[id], article[id]"))
        : [],
    [doc],
  );
  const svgs = useMemo(() => (doc ? listSvgs(doc) : []), [doc]);
  const artboards = useMemo(() => scanArtboards(doc), [doc]);
  const [picked, setPicked] = useState<Set<number>>(() => new Set(scanArtboards(doc).map((a) => a.index)));
  const [boardScale, setBoardScale] = useState(1);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const chosen = artboards.filter((a) => picked.has(a.index));
  const downloadChosen = async () => {
    if (chosen.length === 0) return;
    setProgress({ done: 0, total: chosen.length });
    try {
      await downloadArtboards(chosen, {
        scale: boardScale,
        name: title,
        marking,
        title,
        version,
        user,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      logEvent({ name: "export", params: { kind: chosen.length === 1 ? "png" : "zip" } });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setProgress(null);
    }
  };
  const toggle = (a: Artboard) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(a.index)) next.delete(a.index);
      else next.add(a.index);
      return next;
    });
  const downloadWord =
    chosen.length === 0 ? "Choose an artboard" : chosen.length === 1 ? "Download 1 image" : `Download ${chosen.length} images as a .zip`;

  const png = async (node: HTMLElement | SVGElement, name: string) => {
    setBusy(node);
    try {
      await exportNodePng(node, {
        background,
        scale,
        name,
        marking,
        title,
        version,
        user,
      });
      logEvent({ name: "export", params: { kind: "png" } });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      title={artboards.length ? "Download images" : "Export an image"}
      onClose={onClose}
      footer={
        <>
          {progress ? (
            <span className="field-hint" role="status">
              Rendering {progress.done + (progress.done < progress.total ? 1 : 0)} of {progress.total}…
            </span>
          ) : null}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
          {artboards.length ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={chosen.length === 0 || progress !== null}
              aria-busy={progress !== null}
              onClick={() => void downloadChosen()}
            >
              {downloadWord}
            </button>
          ) : null}
        </>
      }
    >
      {artboards.length ? (
        <section className="artboard-export" aria-labelledby="artboards-heading">
          <h3 id="artboards-heading">Artboards</h3>
          <p className="field-hint">
            Each is rendered at its own size, ready to post or upload. Several download together as one .zip.
          </p>
          <fieldset className="field">
            <legend className="field-label">Size</legend>
            <label className="choice">
              <input type="radio" name="artboard-scale" checked={boardScale === 1} onChange={() => setBoardScale(1)} /> Its own size
            </label>
            <label className="choice">
              <input type="radio" name="artboard-scale" checked={boardScale === 2} onChange={() => setBoardScale(2)} /> Twice the size, for sharp screens
            </label>
          </fieldset>
          <div className="field">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPicked(chosen.length === artboards.length ? new Set() : new Set(artboards.map((a) => a.index)))}
            >
              {chosen.length === artboards.length ? "Choose none" : "Choose all"}
            </button>
          </div>
          <ul className="activity-feed artboard-list">
            {artboards.map((a) => (
              <li key={a.index} className="activity-row">
                <label className="choice">
                  <input type="checkbox" checked={picked.has(a.index)} onChange={() => toggle(a)} /> {a.title}
                </label>
                <span className="activity-when">
                  {a.size.width * boardScale} × {a.size.height * boardScale}
                </span>
              </li>
            ))}
          </ul>
          <h3 style={{ marginTop: "var(--s-5)" }}>Sections and diagrams</h3>
        </section>
      ) : null}

      <div className="field">
        <span className="field-label">Background</span>
        <div className="bg-choices">
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg.value}
              type="button"
              className="bg-choice"
              data-bg={bg.value}
              aria-label={bg.label}
              aria-pressed={background === bg.value}
              onClick={() => setBackground(bg.value)}
            />
          ))}
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="export-scale">
          Scale
        </label>
        <select
          id="export-scale"
          className="toolbar-select"
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
        >
          <option value={1}>1× — screen</option>
          <option value={2}>2× — retina</option>
          <option value={3}>3× — print</option>
        </select>
      </div>

      <h3>Sections</h3>
      {sections.length === 0 ? (
        <p className="field-hint">
          {/* Not a failure, and worth saying why: the export unit is an
              id-bearing section, and a document without them has nothing to
              offer here. */}
          This document has no id-bearing sections, so there is nothing to export
          piece by piece.
        </p>
      ) : (
        <ul className="activity-feed">
          {sections.map((section, i) => (
            <li key={section.id || i} className="activity-row">
              <span>{section.id || `Section ${i + 1}`}</span>
              <span className="activity-when">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy !== null}
                  aria-busy={busy === section}
                  onClick={() => void png(section, `${title}-${section.id || i + 1}`)}
                >
                  PNG
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {svgs.length > 0 ? (
        <>
          <h3 style={{ marginTop: "var(--s-4)" }}>Diagrams</h3>
          <ul className="activity-feed">
            {svgs.map((svg, i) => (
              <li key={i} className="activity-row">
                <span>{describeSvg(svg, i)}</span>
                <span className="activity-when">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy !== null}
                    aria-busy={busy === svg}
                    onClick={() => void png(svg, `${title}-diagram-${i + 1}`)}
                  >
                    PNG
                  </button>{" "}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      // A vector stays a vector: rasterizing a diagram somebody
                      // will paste into a slide defeats the reason they wanted it.
                      exportSvg(svg, `${title}-diagram-${i + 1}`, marking);
                      logEvent({ name: "export", params: { kind: "svg" } });
                    }}
                  >
                    SVG
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Modal>
  );
}
