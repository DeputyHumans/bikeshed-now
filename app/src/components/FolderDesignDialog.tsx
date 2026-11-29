// SPDX-License-Identifier: Apache-2.0
// Folder design…: a Documents folder's design, set or cleared, and the documents already in it restyled one by one (SPEC §25).

import { useState } from "react";

import { ConflictError } from "../api";
import { designUnreadable, restyle, reviewHeld, sentence, setFolderDesign } from "../designs";
import { isExpired } from "../expiry";
import { isDocEditor } from "../roles";
import { designBinding, type DesignRef } from "../templates";
import { isTrashed } from "../trash";
import { breadcrumbFor } from "../workspace/tree";
import { kindOf } from "../workspace/spaces";
import type { DocMeta, FolderMeta } from "../types";
import { DesignPicker } from "./DesignPicker";
import { Modal } from "./Modal";
import { useCatalogue } from "./TemplateGallery";
import { useToast } from "./Toast";

/**
 * A folder's design dresses what is published into it from then on, and
 * nothing already there (SPEC §25 "After that, a document's design is its
 * own"). So setting one is followed by an offer, never an action: the
 * documents in it, its subfolders' too, that wear another design or an older
 * version of this one, restyled one at a time by the single restyle, as their
 * editor. There is no server fan-out: each is a restyle like any other, with
 * its own gates, and what one refuses is said beside its title.
 */

interface Candidate {
  doc: DocMeta;
  /** What it wears now, said beside its title. */
  wears: string;
  /** Its scripts run for its readers, and a new version stops them until someone trusts it again (SPEC §6c). */
  scripts: boolean;
}

interface Skip {
  doc: DocMeta;
  why: string;
}

interface Plan {
  candidates: Candidate[];
  skipped: Skip[];
  /** Already in the latest version of the design. */
  already: number;
}

/** The design a folder wears: its own, else its nearest ancestor's, and which folder that is. */
function effectiveDesign(folder: FolderMeta, folders: readonly FolderMeta[]): { design: DesignRef; from: FolderMeta } | null {
  const trail = breadcrumbFor(folder.folderId, folders);
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const design = trail[i].design;
    if (design?.id) return { design: { id: design.id, title: design.title }, from: trail[i] };
  }
  return null;
}

/** At most `limit` of `run` at a time, in order. */
async function inTurns<T, R>(items: readonly T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const at = next++;
      out[at] = await run(items[at]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Which documents in the folder a restyle into `design` would change, and which it would not touch, and why. */
async function planFor(folder: FolderMeta, folders: readonly FolderMeta[], docs: readonly DocMeta[], me: string, design: DesignRef): Promise<Plan> {
  const inside = new Set([folder.folderId, ...folders.filter((f) => f.ancestors.includes(folder.folderId)).map((f) => f.folderId)]);
  const plan: Plan = { candidates: [], skipped: [], already: 0 };
  const asks: DocMeta[] = [];
  for (const doc of docs) {
    if (!doc.folderId || !inside.has(doc.folderId) || kindOf(doc) !== "document" || isTrashed(doc)) continue;
    if (!isDocEditor(doc, me)) plan.skipped.push({ doc, why: "you can't edit it" });
    else if (doc.unpublished) plan.skipped.push({ doc, why: "it isn't published yet" });
    else if (isExpired(doc.expiresAt)) plan.skipped.push({ doc, why: "its date has passed" });
    else asks.push(doc);
  }
  const bindings = await inTurns(asks, 4, (doc) => designBinding(doc.docId).catch(() => null));
  asks.forEach((doc, i) => {
    const binding = bindings[i];
    if (!binding) {
      plan.skipped.push({ doc, why: "what it wears couldn't be checked" });
      return;
    }
    const wears = binding.design;
    if (wears?.id === design.id && !wears.outOfDate) {
      plan.already += 1;
      return;
    }
    plan.candidates.push({
      doc,
      wears: !wears ? "No design" : wears.id === design.id ? `${wears.title} ${wears.version}, an older version` : wears.title,
      // Missing means trusted, as the record has it.
      scripts: doc.trusted !== false,
    });
  });
  return plan;
}

/** Why one restyle in the run did not happen, in the words that follow its title. */
function whyNot(error: unknown, design: DesignRef): string {
  if (designUnreadable(error)) return `you can't read ${design.title}`;
  if (error instanceof ConflictError) {
    const held = reviewHeld(Number(error.detail.unresolvedCount) || 0, Number(error.detail.pendingSuggestions) || 0);
    if (held) return held;
    if (typeof error.detail.currentVersion === "string") return "a new version came out while this ran";
    if (/sets its own styles/.test(error.message)) return "it sets its own styles";
  }
  return sentence(error instanceof Error ? error.message : String(error));
}

export function FolderDesignDialog({
  folder,
  folders,
  docs,
  me,
  onClose,
}: {
  folder: FolderMeta;
  folders: readonly FolderMeta[];
  /** Everything this account can read, as the workspace lists it. */
  docs: readonly DocMeta[];
  me: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const catalogue = useCatalogue("designs");
  const own: DesignRef | null = folder.design?.id ? { id: folder.design.id, title: folder.design.title } : null;
  const [chosen, setChosen] = useState<DesignRef | null | undefined>(own ?? undefined);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  // What it wears now: kept from the answer, since the folder's record arrives a moment later.
  const [wears, setWears] = useState(() => effectiveDesign(folder, folders));
  const [plan, setPlan] = useState<Plan | "loading" | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ restyled: number; skipped: Skip[] } | null>(null);

  const save = async () => {
    if (chosen === undefined) return;
    setSaving(true);
    try {
      const answer = await setFolderDesign(folder.folderId, chosen ? chosen.id : null);
      const parent = folder.parentId ? folders.find((f) => f.folderId === folder.parentId) : undefined;
      setWears(answer.design ? { design: answer.design, from: folder } : parent ? effectiveDesign(parent, folders) : null);
      setSaved(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const planRestyle = async (design: DesignRef) => {
    setPlan("loading");
    const next = await planFor(folder, folders, docs, me, design);
    setTicked(new Set(next.candidates.filter((c) => !c.scripts).map((c) => c.doc.docId)));
    setPlan(next);
  };

  const run = async (design: DesignRef, current: Plan) => {
    const picked = current.candidates.filter((c) => ticked.has(c.doc.docId));
    const skipped = [...current.skipped];
    let restyled = 0;
    for (const [i, c] of picked.entries()) {
      setProgress({ done: i, total: picked.length });
      try {
        const made = await restyle({ docId: c.doc.docId, baseVersion: c.doc.currentVersion, design: design.id });
        if (!made.deduped) restyled += 1;
      } catch (e) {
        skipped.push({ doc: c.doc, why: whyNot(e, design) });
      }
    }
    setProgress(null);
    setResult({ restyled, skipped });
  };

  const target = wears?.design ?? null;
  const nowLabel = !wears ? "No design" : wears.from.folderId === folder.folderId ? wears.design.title : `${wears.design.title}, from “${wears.from.name}”`;
  const changed = chosen !== undefined && (chosen?.id ?? null) !== (own?.id ?? null);
  // What it would wear with none of its own: the nearest folder above's design, if any.
  const parent = folder.parentId ? folders.find((f) => f.folderId === folder.parentId) : undefined;
  const above = parent ? effectiveDesign(parent, folders) : null;
  const withoutOwn = above ? `Documents published into it wear ${above.design.title}, from “${above.from.name}”` : "Documents published into it wear no design";

  // The run and its summary.
  if (result || progress) {
    return (
      <Modal
        title={`Restyle the documents in “${folder.name}”`}
        wide
        onClose={progress ? () => {} : onClose}
        footer={
          result ? (
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          ) : undefined
        }
      >
        {progress ? (
          <p role="status">
            Restyling {progress.done + 1} of {progress.total}…
          </p>
        ) : result ? (
          <div role="status">
            <p>
              {result.restyled === 1 ? "Restyled 1 document." : `Restyled ${result.restyled} documents.`}
              {result.skipped.length ? ` Skipped ${result.skipped.length}:` : ""}
            </p>
            {result.skipped.length ? <SkipList skipped={result.skipped} /> : null}
          </div>
        ) : null}
      </Modal>
    );
  }

  // Which documents, before anything is changed.
  if (plan && target) {
    const picked = plan === "loading" ? 0 : plan.candidates.filter((c) => ticked.has(c.doc.docId)).length;
    return (
      <Modal
        title={`Restyle the documents in “${folder.name}”`}
        wide
        onClose={onClose}
        footer={
          plan === "loading" ? undefined : (
            <>
              <button type="button" className="btn btn-primary" disabled={picked === 0} onClick={() => void run(target, plan)}>
                {picked === 1 ? "Restyle 1 document" : `Restyle ${picked} documents`}
              </button>
              <span className="spacer" />
              <button type="button" className="btn btn-quiet" onClick={() => setPlan(null)}>
                Back
              </button>
            </>
          )
        }
      >
        {plan === "loading" ? (
          <p role="status">Finding what each document wears…</p>
        ) : (
          <>
            <p className="field-hint">
              Each becomes a new version in {target.title}, with nothing else changed.
              {plan.already ? ` ${plan.already === 1 ? "1 already wears" : `${plan.already} already wear`} the latest ${target.title}.` : ""}
            </p>
            {plan.candidates.length ? (
              <ul className="restyle-list">
                {plan.candidates.map((c) => (
                  <li key={c.doc.docId}>
                    <label>
                      <input
                        type="checkbox"
                        checked={ticked.has(c.doc.docId)}
                        onChange={(e) => {
                          const next = new Set(ticked);
                          if (e.target.checked) next.add(c.doc.docId);
                          else next.delete(c.doc.docId);
                          setTicked(next);
                        }}
                      />
                      <span>{c.doc.title}</span>
                    </label>
                    <span className="caption">
                      {c.wears}
                      {c.scripts ? " · runs scripts, which stop until someone trusts it again" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nothing to restyle.</p>
            )}
            {plan.skipped.length ? (
              <>
                <h3 className="restyle-skipped">Left as they are</h3>
                <SkipList skipped={plan.skipped} />
              </>
            ) : null}
          </>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title={`Design of “${folder.name}”`}
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-primary" disabled={!changed || saving} aria-busy={saving} onClick={() => void save()}>
            Save
          </button>
          {target ? (
            <button type="button" className="btn" onClick={() => void planRestyle(target)}>
              Restyle the documents in it
            </button>
          ) : null}
        </>
      }
    >
      <p className="design-now">
        <span className="field-label">Now</span> <span data-testid="design-now">{nowLabel}</span>
      </p>
      {saved ? (
        <p role="status">
          Saved. {target ? `Documents published into it from now on wear ${target.title}. Restyle the ones already there?` : "Documents published into it from now on wear no design."}
        </p>
      ) : (
        <p className="field-hint">
          Documents published into it from now on wear its design, in its subfolders too unless they choose their own. Those already in it keep theirs until they're restyled.
        </p>
      )}
      <DesignPicker
        catalogue={catalogue}
        value={chosen}
        folder={own}
        current={own ?? undefined}
        none={own ? { label: "No design of its own", description: withoutOwn } : null}
        onChoose={(next) => {
          setChosen(next);
          setSaved(false);
        }}
        onSubmit={() => {
          if (changed && !saving) void save();
        }}
      />
    </Modal>
  );
}

function SkipList({ skipped }: { skipped: Skip[] }) {
  return (
    <ul className="restyle-list">
      {skipped.map((s) => (
        <li key={s.doc.docId}>
          <span>{s.doc.title}</span>
          <span className="caption">{s.why}</span>
        </li>
      ))}
    </ul>
  );
}
