// SPDX-License-Identifier: Apache-2.0
// The Use panel: a template previewed in the design it would wear, its title, where it goes, and Use (SPEC §25, §26).

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../auth";
import { agentHandoff, type HandoffRole } from "../agent/handoff";
import { useSendToAgent } from "../agent/send";
import { getDoc, getPublicDoc, getVersion } from "../firestore";
import {
  catalogueItems,
  composePreview,
  fetchCatalogue,
  folderDesign,
  makeFromTemplate,
  makingPart,
  putInWords,
  resolveUseDesign,
  useDesignLine,
  type Catalogue,
  type DesignRef,
} from "../templates";
import { contentBase } from "../viewer/frameMode";
import { breadcrumbFor } from "../workspace/tree";
import { kindOf, SPACE } from "../workspace/spaces";
import { FolderPicker } from "./FolderPicker";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import type { FolderMeta } from "../types";

export interface UseTarget {
  id: string;
  title: string;
  /** Its own design; undefined when the caller does not know, and the panel looks it up. */
  design?: DesignRef | null;
  /** The link key that opened it. */
  linkKey?: string;
  /** Its current version and page, when the caller has them. */
  head?: Head | null;
  /** Whose it is, for what "Send to your agent" says this person may do. */
  owner?: string;
}

interface Head {
  version: string;
  entry: string;
}

/** An item's current version and page: a member reads its record, anyone the public mirror. */
async function headOf(id: string): Promise<Head | null> {
  try {
    const meta = await getDoc(id).catch(() => null);
    if (meta?.currentVersion) {
      const version = await getVersion(id, meta.currentVersion).catch(() => null);
      if (version) return { version: meta.currentVersion, entry: version.entry };
    }
    const mirror = await getPublicDoc(id);
    return mirror ? { version: mirror.currentVersion, entry: mirror.entry } : null;
  } catch {
    // Neither a member nor a public reader: no preview, and everything else still works.
    return null;
  }
}

/** The text of one of an item's files, or null. */
async function fileText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { credentials: "same-origin" });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/**
 * The preview and the instructions, both read from the template's own files.
 * The preview is a separate, inert document: no scripts run in it, whoever
 * vouched for the template, because a preview is not worth running anybody's
 * code (viewer/preview.ts).
 */
function useTemplateFiles(target: UseTarget, design: DesignRef | null, ownDesign: DesignRef | null | undefined) {
  const [head, setHead] = useState<Head | null | undefined>(target.head ?? undefined);
  const [page, setPage] = useState<string | null>(null);
  const [instructions, setInstructions] = useState<string | null>(null);
  const [designCss, setDesignCss] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (head !== undefined) return;
    let live = true;
    void headOf(target.id).then((h) => live && setHead(h));
    return () => {
      live = false;
    };
  }, [head, target.id]);

  const base = head ? contentBase(target.id, head.version, target.linkKey) : null;
  useEffect(() => {
    if (!head || !base) return;
    let live = true;
    void fileText(base + head.entry).then((text) => live && setPage(text));
    void fileText(base + "AGENTS.md").then((text) => live && setInstructions(text ? makingPart(text) : null));
    return () => {
      live = false;
    };
  }, [head, base]);

  // The template's own design is already in its page; any other is laid in.
  // Keyed by id: the rule hands back a new object on every render.
  const designId = design?.id ?? null;
  const same = designId === (ownDesign?.id ?? null);
  useEffect(() => {
    if (same) {
      setDesignCss(undefined);
      return;
    }
    if (!designId) {
      setDesignCss(null);
      return;
    }
    let live = true;
    void headOf(designId).then((h) => {
      if (live) setDesignCss(h ? `${contentBase(designId, h.version)}_design/design.css` : undefined);
    });
    return () => {
      live = false;
    };
  }, [same, designId]);

  const preview = useMemo(
    () => (page !== null && base ? composePreview(page, base, same ? undefined : designCss) : null),
    [page, base, designCss, same],
  );
  return { head, preview, instructions };
}

function DesignChoices({
  catalogue,
  value,
  onChoose,
}: {
  catalogue: Catalogue | null;
  value: DesignRef | null | undefined;
  onChoose: (design: DesignRef | null) => void;
}) {
  if (!catalogue) return <p className="field-hint">Finding design systems…</p>;
  const groups: Array<[string, Catalogue[keyof Catalogue]]> = [
    ["Built in", catalogue.builtIn],
    ["Yours", catalogue.yours],
    ["Shared with you", catalogue.shared],
  ];
  const option = (id: string | null, label: string) => (
    <li key={id ?? "none"}>
      <button
        type="button"
        className="folder-link"
        role="option"
        aria-selected={value !== undefined && (value?.id ?? null) === id}
        onClick={() => onChoose(id === null ? null : { id, title: label })}
      >
        <span className="folder-name">{label}</span>
      </button>
    </li>
  );
  return (
    <ul className="folder-tree use-designs" role="listbox" aria-label="Design">
      {groups.flatMap(([heading, items]) =>
        items.length
          ? [
              <li key={heading} className="use-designs-heading" role="presentation">
                {heading}
              </li>,
              ...items.map((item) => option(item.id, item.title)),
            ]
          : [],
      )}
      {option(null, "No design")}
    </ul>
  );
}

export function UsePanel({
  target,
  folders,
  fromFolderId = null,
  onClose,
}: {
  target: UseTarget;
  folders: readonly FolderMeta[];
  /** The folder the person came from: where the document goes unless they choose, when it is a Documents folder. */
  fromFolderId?: string | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const send = useSendToAgent();
  const { emailLower } = useAuth();
  const me = emailLower ?? "";
  const documentFolders = useMemo(() => folders.filter((f) => kindOf(f) === "document"), [folders]);
  const [title, setTitle] = useState(target.title);
  const [folderId, setFolderId] = useState<string | null>(
    fromFolderId && documentFolders.some((f) => f.folderId === fromFolderId) ? fromFolderId : null,
  );
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<DesignRef | null | undefined>(undefined);
  const [choosing, setChoosing] = useState(false);
  const [designs, setDesigns] = useState<Catalogue | null>(null);
  const [ownDesign, setOwnDesign] = useState<DesignRef | null | undefined>(target.design);
  const [busy, setBusy] = useState(false);

  // A template opened from its own page does not carry its design; the catalogue does.
  useEffect(() => {
    if (ownDesign !== undefined) return;
    let live = true;
    fetchCatalogue("templates").then(
      (c) => live && setOwnDesign(catalogueItems(c).find((i) => i.id === target.id)?.design ?? null),
      () => live && setOwnDesign(null),
    );
    return () => {
      live = false;
    };
  }, [ownDesign, target.id]);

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
  const files = useTemplateFiles(target, design, ownDesign);
  const place = [SPACE.document.name, ...breadcrumbFor(folderId, documentFolders).map((f) => f.name)].join(" ▸ ");
  const role: HandoffRole = target.owner && target.owner === me ? "owner" : "reader";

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
          <span className="spacer" />
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              send(
                agentHandoff({
                  origin: window.location.origin,
                  item: { id: target.id, title: target.title, kind: "template", version: files.head?.version, linkKey: target.linkKey },
                  role,
                }),
              )
            }
          >
            Send to your agent
          </button>
        </>
      }
    >
      <div className="use-preview">
        {files.preview ? (
          <iframe
            className="use-preview-frame"
            title={`Preview of ${target.title}`}
            sandbox="allow-same-origin"
            tabIndex={-1}
            srcDoc={files.preview}
          />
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
        <DesignChoices
          catalogue={designs}
          value={chosen}
          onChoose={(next) => {
            setChosen(next);
            setChoosing(false);
          }}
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
            onChange={(next) => {
              setFolderId(next);
              setPicking(false);
            }}
          />
        ) : null}
        <span className="field-hint">{putInWords(folder, me)}</span>
      </div>

      {files.instructions ? (
        <details className="use-instructions">
          <summary>Instructions for agents</summary>
          <pre className="use-instructions-text">{files.instructions}</pre>
          <p className="field-hint">Readers and their agents see these.</p>
        </details>
      ) : null}
    </Modal>
  );
}
