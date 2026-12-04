// SPDX-License-Identifier: Apache-2.0
// "Try it on a document": the picker the other way round, from a design's page, one of your documents previewed wearing it (SPEC §25).

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AgentButton } from "../agent/AgentButton";
import { designAwareHandoff } from "../agent/handoff";
import { addressOf } from "../address";
import { previewDesign, refusalWords, restyle, selfStyled } from "../designs";
import { listMyDocs } from "../firestore";
import { isDocEditor } from "../roles";
import type { DocMeta } from "../types";
import { Modal } from "./Modal";
import { Stage } from "./DesignDialog";
import { useToast } from "./Toast";

/** How many of a person's documents it offers: the ones they changed last. */
export const TRY_ON = 12;

/** The documents a design can be tried on: theirs to edit, not trashed, not a template or a design, newest change first. */
export function documentsToTry(docs: readonly DocMeta[], emailLower: string): DocMeta[] {
  const when = (d: DocMeta) => (d.latest?.at ?? d.updatedAt)?.toMillis?.() ?? 0;
  return docs
    .filter((d) => !d.kind && !d.trashed && !d.unpublished && isDocEditor(d, emailLower))
    .sort((a, b) => when(b) - when(a))
    .slice(0, TRY_ON);
}

/**
 * From a design system's page: its signed-in readers choose one of their
 * recent documents and see it wearing this design before they use it. Using
 * it is a restyle of that document's current version, as Design… makes, and
 * the server decides; a page that sets its own styles is refused in words,
 * and offered to its agent to make design-aware, then dress in this one.
 */
export function TryDesignDialog({ design, emailLower, onClose }: { design: { id: string; title: string }; emailLower: string; onClose: () => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [all, setAll] = useState<DocMeta[] | null>(null);
  const [chosen, setChosen] = useState<DocMeta | null>(null);
  const [preview, setPreview] = useState<{ docId: string; html?: string; error?: string; selfStyled?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  useEffect(() => listMyDocs(emailLower, setAll, () => setAll([])), [emailLower]);
  const docs = useMemo(() => (all ? documentsToTry(all, emailLower) : null), [all, emailLower]);

  useEffect(() => {
    if (!chosen) return;
    let live = true;
    setRefused(null);
    previewDesign(chosen.docId, design.id).then(
      (got) => live && setPreview({ docId: chosen.docId, html: got.html }),
      (e) => live && setPreview({ docId: chosen.docId, error: refusalWords(e, "restyle"), selfStyled: selfStyled(e) }),
    );
    return () => {
      live = false;
    };
  }, [chosen, design.id]);
  const shown = preview && chosen && preview.docId === chosen.docId ? preview : null;

  const apply = async () => {
    if (!chosen || busy) return;
    setBusy(true);
    try {
      const result = await restyle({ docId: chosen.docId, baseVersion: chosen.currentVersion, design: design.id });
      toast.show(result.deduped ? `“${chosen.title}” already wears ${design.title}.` : `“${chosen.title}” now wears ${design.title}, as ${result.versionId}.`, {
        label: "Open it",
        onSelect: () => navigate(`/d/${chosen.docId}`),
      });
      onClose();
    } catch (e) {
      setRefused(refusalWords(e, "restyle"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Try ${design.title} on a document`}
      wide
      className="modal-design"
      onClose={onClose}
      footer={
        chosen && shown?.selfStyled ? (
          // A page that sets its own styles: its agent makes it design-aware, then dresses it in this design.
          <AgentButton
            className="btn btn-primary"
            handoff={{
              text: () =>
                designAwareHandoff({
                  origin: window.location.origin,
                  item: { id: chosen.docId, address: addressOf(chosen), title: chosen.title, kind: "document", version: chosen.currentVersion },
                  design,
                }),
            }}
            words={(name) => `Have ${name ?? "your agent"} make it design-aware`}
            onSent={onClose}
          />
        ) : (
          <div className="design-foot">
            <button type="button" className="btn btn-primary" disabled={!chosen || busy || !!shown?.error} aria-busy={busy} onClick={() => void apply()}>
              {chosen ? `Use ${design.title} on “${chosen.title}”` : "Choose a document"}
            </button>
            <p className="design-consequence">{chosen ? <span>Publishes a new version of it; its readers see the new look.</span> : <span>Choose one of your documents to see it here.</span>}</p>
          </div>
        )
      }
    >
      <Stage title={chosen?.title ?? design.title} html={shown?.html} error={shown?.error} waiting={!chosen} />
      <div className="design-side">
        {!docs ? (
          <p className="field-hint">Finding your documents…</p>
        ) : !docs.length ? (
          <p className="field-hint">You have no documents to try it on yet.</p>
        ) : (
          <div className="design-cards try-docs" role="listbox" aria-label="Your documents">
            {docs.map((d) => (
              <div
                key={d.docId}
                role="option"
                tabIndex={chosen?.docId === d.docId || (!chosen && d === docs[0]) ? 0 : -1}
                aria-selected={chosen?.docId === d.docId}
                className="design-card"
                onClick={() => setChosen(d)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setChosen(d);
                  }
                }}
              >
                <span className="design-card-text">
                  <span className="design-card-name">{d.title}</span>
                  {d.latest?.description ? <span className="design-card-description">{d.latest.description}</span> : null}
                </span>
              </div>
            ))}
          </div>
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
