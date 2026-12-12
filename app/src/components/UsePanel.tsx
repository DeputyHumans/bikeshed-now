// SPDX-License-Identifier: Apache-2.0
// The Use panel: a template previewed in the design it would wear, its title, where it goes, and Use (SPEC §25, §26).

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../auth";
import { makeDocumentHandoff } from "../agent/handoff";
import { AgentButton } from "../agent/AgentButton";
import { previewDesign } from "../designs";
import { getDoc, getPublicDoc, getVersion } from "../firestore";
import {
  catalogueItems,
  fetchCatalogue,
  folderDesign,
  makeFromTemplate,
  putInWords,
  resolveUseDesign,
  useDesignLine,
  type Catalogue,
  type DesignRef,
} from "../templates";
import { contentBase } from "../viewer/frameMode";
import { breadcrumbFor } from "../workspace/tree";
import { rootOf } from "../workspace/sync";
import { kindOf, SPACE } from "../workspace/spaces";
import { AgentsInstructions, useAgentsFile } from "./AgentsPanel";
import { DesignPicker } from "./DesignPicker";
import { FolderPicker, withMade, type MadeFolder } from "./FolderPicker";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import type { FolderMeta, SourceFormat } from "../types";

export interface UseTarget {
  id: string;
  /** Its address now, for the link an agent is sent; absent means its id. */
  address?: string;
  title: string;
  /** Its own design; undefined when the caller does not know, and the panel looks it up. */
  design?: DesignRef | null;
  /** The link key that opened it. */
  linkKey?: string;
  /** Its current version and page, when the caller has them. */
  head?: Head | null;
}

export interface Head {
  version: string;
  entry: string;
  /** Which designs it can wear: a Markdown template can wear none, an HTML one cannot be without one. */
  format?: SourceFormat;
}

/** An item's current version and page: a member reads its record, anyone the public mirror. A synced folder's README frame reads it too (ReadmeFrame.tsx). */
export async function headOf(id: string): Promise<Head | null> {
  try {
    const meta = await getDoc(id).catch(() => null);
    if (meta?.currentVersion) {
      const version = await getVersion(id, meta.currentVersion).catch(() => null);
      if (version) return { version: meta.currentVersion, entry: version.entry, format: version.format };
    }
    const mirror = await getPublicDoc(id);
    return mirror ? { version: mirror.currentVersion, entry: mirror.entry, format: mirror.format } : null;
  } catch {
    // Neither a member nor a public reader: no preview, and everything else still works.
    return null;
  }
}

/**
 * The template as the new document would look, from the server (`POST
 * /design` `op: "preview"`): its current version in the design the rule
 * picked, rendered as Use would dress it, stored nowhere. Where no design can
 * dress it, a page that sets its own styles or an HTML page asked to wear
 * none, the server says so, and the template is shown as it is instead, which
 * is what Use makes of it then. Either way the frame runs nothing.
 */
export function usePreview(target: UseTarget, designId: string | null, ready: boolean) {
  const [head, setHead] = useState<Head | null | undefined>(target.head ?? undefined);
  const [shown, setShown] = useState<{ key: string; html: string | null } | null>(null);

  useEffect(() => {
    if (head !== undefined) return;
    let live = true;
    void headOf(target.id).then((h) => live && setHead(h));
    return () => {
      live = false;
    };
  }, [head, target.id]);

  const key = designId ?? "none";
  useEffect(() => {
    if (!ready) return;
    let live = true;
    previewDesign(target.id, designId, target.linkKey).then(
      (got) => live && setShown({ key, html: got.html }),
      () => live && setShown({ key, html: null }),
    );
    return () => {
      live = false;
    };
  }, [ready, target.id, target.linkKey, designId, key]);

  const answered = shown?.key === key ? shown : null;
  const asItIs = answered && answered.html === null && head ? `${contentBase(target.id, head.version, target.linkKey)}${head.entry}` : null;
  return { head, html: answered?.html ?? null, asItIs };
}

export function UsePanel({
  target,
  folders,
  fromFolderId = null,
  presetDesign,
  onBack,
  onClose,
}: {
  target: UseTarget;
  folders: readonly FolderMeta[];
  /** The folder the person came from: where the document goes unless they choose, when it is a Documents folder. */
  fromFolderId?: string | null;
  /** A design already chosen, by Use this design system: the panel starts with it, as if chosen here (SPEC §25). */
  presetDesign?: DesignRef;
  /** Back to where the template was chosen, when it was chosen in a step before this one. */
  onBack?: () => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { emailLower } = useAuth();
  const me = emailLower ?? "";
  // Folders made from Put in, named and placed here until the folder list holds them.
  const [made, setMade] = useState<MadeFolder[]>([]);
  const documentFolders = useMemo(() => withMade(folders.filter((f) => kindOf(f) === "document"), made, "document", me), [folders, made, me]);
  const [title, setTitle] = useState(target.title);
  const [folderId, setFolderId] = useState<string | null>(
    fromFolderId && documentFolders.some((f) => f.folderId === fromFolderId) ? fromFolderId : null,
  );
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<DesignRef | null | undefined>(presetDesign);
  const [choosing, setChoosing] = useState(false);
  const [designs, setDesigns] = useState<Catalogue | null>(null);
  const [ownDesign, setOwnDesign] = useState<DesignRef | null | undefined>(target.design);
  const [busy, setBusy] = useState(false);

  // A template opened from its own page does not carry its design; the catalogue does. A design handed in decides instead.
  useEffect(() => {
    if (ownDesign !== undefined || presetDesign) return;
    let live = true;
    fetchCatalogue("templates").then(
      (c) => live && setOwnDesign(catalogueItems(c).find((i) => i.id === target.id)?.design ?? null),
      () => live && setOwnDesign(null),
    );
    return () => {
      live = false;
    };
  }, [ownDesign, presetDesign, target.id]);

  useEffect(() => {
    if (!choosing || designs) return;
    let live = true;
    fetchCatalogue("designs").then(
      (c) => live && setDesigns(c),
      (e: Error) => {
        if (!live) return;
        toast.error(e.message);
        setChoosing(false);
      },
    );
    return () => {
      live = false;
    };
  }, [choosing, designs, toast]);

  const folder = folderId ? documentFolders.find((f) => f.folderId === folderId) : undefined;
  const { design, reason } = resolveUseDesign({
    chosen,
    folder: folderDesign(folderId, documentFolders),
    template: ownDesign,
  });
  // Once its own design is known, so the first preview is not one of no design at all; at once, with a design handed in.
  const preview = usePreview(target, design?.id ?? null, ownDesign !== undefined || presetDesign !== undefined);
  const instructions = useAgentsFile(target.id, target.linkKey);
  const place = [SPACE.document.name, ...breadcrumbFor(folderId, documentFolders).map((f) => f.name)].join(" ▸ ");

  const use = async () => {
    setBusy(true);
    try {
      const made = await makeFromTemplate({
        templateId: target.id,
        title: title.trim() || target.title,
        folderId,
        ...(chosen !== undefined ? { design: chosen ? chosen.id : null } : {}),
        ...(target.linkKey ? { k: target.linkKey } : {}),
      });
      onClose();
      // Straight into the editor: a copy is there to be filled in.
      navigate(`/d/${made.docId}?edit=1`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={target.title}
      onClose={onClose}
      wide
      footer={
        <>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void use()}
          >
            Use this template
          </button>
          {onBack ? (
            <button type="button" className="btn" onClick={onBack}>
              Back
            </button>
          ) : null}
          <span className="spacer" />
          <AgentButton
            className="btn btn-quiet"
            handoff={{
              // What is chosen when it is pressed: a design chosen here or handed in, a title typed, a place picked.
              text: () =>
                makeDocumentHandoff({
                  origin: window.location.origin,
                  template: { id: target.id, address: target.address, title: target.title, linkKey: target.linkKey },
                  ...(chosen !== undefined ? { design: chosen } : {}),
                  ...(title.trim() && title.trim() !== target.title ? { title: title.trim() } : {}),
                  ...(folderId ? { place: { id: folderId, path: place } } : {}),
                }),
              keyed: Boolean(target.linkKey),
            }}
          />
        </>
      }
    >
      <div className="use-preview">
        {preview.html ? (
          <iframe
            className="use-preview-frame"
            title={`Preview of ${target.title}`}
            sandbox="allow-same-origin"
            tabIndex={-1}
            srcDoc={preview.html}
          />
        ) : preview.asItIs ? (
          <iframe className="use-preview-frame" title={`Preview of ${target.title}`} sandbox="allow-same-origin" tabIndex={-1} src={preview.asItIs} />
        ) : (
          <span className="skeleton use-preview-skeleton" aria-hidden="true" />
        )}
      </div>

      <dl className="details-list use-fields">
        <dt>Design</dt>
        <dd className="use-design">
          <span data-testid="design-line">{useDesignLine(design, reason)}</span>
          <button type="button" className="btn btn-sm" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
            Change
          </button>
        </dd>
      </dl>
      {choosing ? (
        <DesignPicker
          catalogue={designs}
          // The one the rule picked is the one chosen until another is.
          value={chosen !== undefined ? chosen : design}
          folder={folderDesign(folderId, documentFolders)}
          // Only a Markdown page can be without one: an HTML template's page links the design's stylesheet.
          none={preview.head?.format === "markdown" ? { label: "No design", description: "Bikeshed's own look for Markdown" } : null}
          onChoose={(next, how) => {
            // An arrow previews it; a click or Enter picks it, and the list has done its job.
            setChosen(next);
            if (how.commit) setChoosing(false);
          }}
          onSubmit={() => void use()}
        />
      ) : null}

      <div className="field" style={{ marginTop: "var(--s-3)" }}>
        <label className="field-label" htmlFor="use-title">
          Title
        </label>
        <input id="use-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div className="field">
        <span className="field-label" id="use-put-in">
          Put in
        </span>
        <button
          type="button"
          className="btn use-put-in"
          aria-labelledby="use-put-in use-put-in-place"
          aria-expanded={picking}
          onClick={() => setPicking((v) => !v)}
        >
          <span id="use-put-in-place">{place}</span>
        </button>
        {picking ? (
          <FolderPicker
            space="document"
            folders={documentFolders}
            value={folderId}
            label="Put in"
            allowCreate
            onChange={(next, created) => {
              if (created) setMade((list) => [...list, created]);
              setFolderId(next);
              setPicking(false);
            }}
          />
        ) : null}
        <span className="field-hint">{putInWords(folder, me, rootOf(folder?.sync, folders))}</span>
      </div>

      {/* The template's own panel, as its page's menu opens it: one panel, never two copies of it. */}
      {instructions?.exists ? (
        <details className="use-instructions">
          <summary>Instructions for agents</summary>
          <AgentsInstructions html={instructions.html} />
        </details>
      ) : null}
    </Modal>
  );
}
