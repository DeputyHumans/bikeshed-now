// SPDX-License-Identifier: Apache-2.0
// The reading map: one layer of where readers' pointers were, drawn over the page in the viewer's own DOM, never in the document (SPEC §17 "How each part was read", ADR 0062).

import { useEffect, useMemo, useState } from "react";
import { measureLayout } from "../engagement/collector";
import {
  cellsOf,
  firstLayer,
  layerCoverage,
  layerOf,
  LAYERS,
  mostInView,
  PHONE_NOTE,
  sectionLine,
  whyEmpty,
  type Layer,
} from "../engagement/map";
import { fetchEngagement, type EngagementReport } from "../engagement/report";
import { scanSections } from "../engagement/sections";
import { watchResize, watchScroll } from "../viewer/frameWatch";

interface Props {
  docId: string;
  /** The version the map was asked for, which is the one on screen. */
  version: string;
  /** The reading frame's document, read and never written. */
  frameDoc: Document | null;
  /** Changes with every load of the frame, so a reload is measured afresh. */
  epoch: number;
  layer: Layer;
  onClose: () => void;
}

/**
 * The faintest cell's opacity over the scrim: at 0.3 it stays 1.5:1 or more
 * against the scrim over a white, grey or near-black page, and every step of
 * the ramp darkens monotonically on each.
 */
const CELL_FLOOR = 0.3;

type Load = { state: "loading" } | { state: "failed" } | { state: "ready"; report: EngagementReport };

/** Where the frame's viewport sits in the stage, and how big it is. */
interface Place {
  top: number;
  left: number;
  width: number;
  height: number;
}

function placeOf(doc: Document): Place | null {
  const el = doc.defaultView?.frameElement as HTMLElement | null | undefined;
  if (!el) return null;
  return { top: el.offsetTop + el.clientTop, left: el.offsetLeft + el.clientLeft, width: el.clientWidth, height: el.clientHeight };
}

export function ReadingMap({ docId, version, frameDoc, epoch, layer: asked, onClose }: Props) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [layer, setLayer] = useState<Layer>(asked);
  // Bumped by every scroll and resize of the frame, so the boxes are measured again.
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setLoad({ state: "loading" });
    // Every grid is in the report for all readers; one input's report holds only its own.
    fetchEngagement(docId, { version, input: "all" }).then(
      (report) => {
        if (!live) return;
        setLoad({ state: "ready", report });
        setLayer((l) => firstLayer(report, l));
      },
      () => live && setLoad({ state: "failed" }),
    );
    return () => {
      live = false;
    };
  }, [docId, version]);

  useEffect(() => {
    if (!frameDoc) return;
    const bump = () => setTick((t) => t + 1);
    const stops = [watchScroll(frameDoc, bump), watchResize(frameDoc, bump)];
    return () => stops.forEach((stop) => stop());
  }, [frameDoc, epoch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    // Focus may be in the page, whose keys never reach this window.
    const targets = [window, frameDoc?.defaultView].filter(Boolean) as Window[];
    targets.forEach((t) => t.addEventListener("keydown", onKey));
    return () => targets.forEach((t) => t.removeEventListener("keydown", onKey));
  }, [frameDoc, onClose]);

  const scan = useMemo(() => (frameDoc ? scanSections(frameDoc) : null), [frameDoc, epoch]);
  const report = load.state === "ready" ? load.report : null;
  const spec = layerOf(layer);
  const fits = !!report && !!scan && report.measured && report.sig === scan.sig;

  const drawn = useMemo(() => {
    if (!fits || !frameDoc || !scan || !report) return null;
    const geometry = measureLayout(scan, frameDoc);
    const place = placeOf(frameDoc);
    if (!geometry || !place) return null;
    const cells = cellsOf(report.sections, spec, geometry.boxes).filter(
      (c) => c.top < geometry.vh && c.top + c.height > 0 && c.left < geometry.vw && c.left + c.width > 0,
    );
    const at = mostInView(geometry.boxes, geometry.vw, geometry.vh);
    const section = report.sections.find((s) => s.index === at) ?? null;
    return { cells, place, line: section ? sectionLine(section, spec) : null };
    // `tick` is the frame's scroll and size, which the boxes are measured from.
  }, [fits, frameDoc, scan, report, spec, tick]);

  // Each reason once, with the layers it closes.
  const closed = new Map<string, string[]>();
  if (report) {
    for (const l of LAYERS) {
      const why = whyEmpty(report, l);
      if (why) closed.set(why, [...(closed.get(why) ?? []), l.label]);
    }
  }
  const empty = report ? whyEmpty(report, spec) : null;

  let status: string | null = null;
  if (load.state === "loading") status = "Loading the map…";
  else if (load.state === "failed") status = "Couldn’t load the map. Close it and try again.";
  else if (report && !report.measured) status = "Nobody’s reading of this version has been measured yet.";
  else if (!fits) status = "This page is laid out differently from when it was read, so the map can’t be drawn over it.";

  return (
    <>
      {drawn ? (
        <div
          className="reading-map"
          aria-hidden="true"
          data-layer={layer}
          style={{ top: drawn.place.top, left: drawn.place.left, width: drawn.place.width, height: drawn.place.height }}
        >
          <div className="reading-map-scrim" />
          {drawn.cells.map((c) => (
            <span
              key={`${c.section}:${c.cell}`}
              className="reading-map-cell"
              data-section={c.section}
              data-cell={c.cell}
              style={{ top: c.top, left: c.left, width: c.width, height: c.height, opacity: CELL_FLOOR + (1 - CELL_FLOOR) * c.shade }}
            />
          ))}
        </div>
      ) : null}
      <section className="reading-map-bar" aria-label="Reading map">
        <div className="reading-map-head">
          <div className="pane-toggle" role="group" aria-label="What the map shows">
            {LAYERS.map((l) => {
              const why = report ? whyEmpty(report, l) : null;
              return (
                <button key={l.id} type="button" aria-pressed={layer === l.id} disabled={!report || !!why} title={why ?? undefined} onClick={() => setLayer(l.id)}>
                  {l.label}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-quiet btn-sm" onClick={onClose} aria-label="Close the reading map">
            Close
          </button>
        </div>
        {status ? (
          <p className="caption reading-map-status" role="status">
            {status}
          </p>
        ) : (
          <>
            <p className="caption engagement-key">
              <span className="engagement-key-ramp" aria-hidden="true" /> {spec.key}, less to more
            </p>
            {drawn?.line ? (
              <p className="reading-map-line" aria-live="polite">
                {drawn.line}
              </p>
            ) : null}
            {spec.input === "touch" && !empty ? <p className="caption">{PHONE_NOTE}</p> : null}
            {report
              ? layerCoverage(report, spec).map((line) => (
                  <p key={line} className="caption">
                    {line}
                  </p>
                ))
              : null}
            {[...closed].map(([why, labels]) => (
              <p key={why} className="caption reading-map-closed">
                {labels.join(", ")}: {why}
              </p>
            ))}
          </>
        )}
      </section>
    </>
  );
}
