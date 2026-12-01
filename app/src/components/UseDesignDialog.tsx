// SPDX-License-Identifier: Apache-2.0
// Use this design system: choose a template, previewed wearing the design, then the Use panel with the design chosen (SPEC §25, §26).

import { useEffect, useState } from "react";

import { catalogueItems, type DesignRef } from "../templates";
import type { FolderMeta } from "../types";
import { Stage } from "./DesignDialog";
import { DesignPicker } from "./DesignPicker";
import { Modal } from "./Modal";
import { useCatalogue } from "./TemplateGallery";
import { UsePanel, usePreview } from "./UsePanel";

/** How long the arrows rest on a template before it is previewed: each preview asks the server. */
export const PREVIEW_SETTLE_MS = 250;

/**
 * The template highlighted, as the new document would look: the server
 * dresses it in this design (`previewDesign(templateId, designId)`), or,
 * where no design can dress it, it is shown as it is, as the Use panel does.
 * Keyed on the template, so each one finds its own current version.
 */
function TemplateStage({ template, design }: { template: DesignRef; design: DesignRef }) {
  const preview = usePreview({ id: template.id, title: template.title }, design.id, true);
  return <Stage title={template.title} html={preview.html ?? undefined} src={preview.asItIs ?? undefined} waiting={false} />;
}

/**
 * From a design system's page, its signed-in readers make a document wearing
 * it. First a template, chosen with the design picker's machinery, covers 25
 * at a time, and seen wearing this design before anything is made; "Or dress
 * one of your documents" leads to Try it on a document instead. Then the Use
 * panel, with this design chosen: title, Put in, Use, which makes it and opens
 * the editor. Back returns to the templates with the same one highlighted.
 */
export function UseDesignDialog({
  design,
  folders,
  onTry,
  onClose,
}: {
  design: DesignRef;
  folders: readonly FolderMeta[];
  /** "Or dress one of your documents": Try it on a document. */
  onTry: () => void;
  onClose: () => void;
}) {
  const catalogue = useCatalogue("templates");
  const [step, setStep] = useState<"choose" | "use">("choose");
  // The template highlighted, and the one previewed: a click or Enter previews at once, the arrows once they rest.
  const [chosen, setChosen] = useState<DesignRef | undefined>(undefined);
  const [shown, setShown] = useState<DesignRef | undefined>(undefined);
  useEffect(() => {
    if (!chosen || chosen.id === shown?.id) return;
    const t = setTimeout(() => setShown(chosen), PREVIEW_SETTLE_MS);
    return () => clearTimeout(t);
  }, [chosen, shown]);

  if (step === "use" && chosen) {
    const item = catalogue ? catalogueItems(catalogue).find((i) => i.id === chosen.id) : undefined;
    return (
      <UsePanel
        target={{ id: chosen.id, title: chosen.title, ...(item ? { design: item.design ?? null, mine: item.mine } : {}) }}
        folders={folders}
        presetDesign={design}
        onBack={() => setStep("choose")}
        onClose={onClose}
      />
    );
  }

  const next = () => {
    if (chosen) setStep("use");
  };
  return (
    <Modal
      title={`Use ${design.title}`}
      wide
      className="modal-design"
      onClose={onClose}
      footer={
        <div className="design-foot">
          <button type="button" className="btn btn-primary" disabled={!chosen} onClick={next}>
            {chosen ? `Continue with “${chosen.title}”` : "Choose a template"}
          </button>
          {chosen ? (
            <p className="design-consequence">
              <span>Next you name it and choose where it goes.</span>
            </p>
          ) : null}
        </div>
      }
    >
      {shown ? (
        <TemplateStage key={shown.id} template={shown} design={design} />
      ) : (
        <Stage title={design.title} waiting hint={`Choose a template to see it wearing ${design.title}.`} />
      )}
      <div className="design-side">
        <DesignPicker
          space="templates"
          label="Templates"
          catalogue={catalogue}
          value={chosen}
          onChoose={(picked, how) => {
            if (!picked) return;
            setChosen(picked);
            if (how.commit) setShown(picked);
          }}
          onSubmit={next}
          focusSearch
        />
        <button type="button" className="btn btn-quiet btn-sm use-design-try" onClick={onTry}>
          Or dress one of your documents
        </button>
      </div>
    </Modal>
  );
}
