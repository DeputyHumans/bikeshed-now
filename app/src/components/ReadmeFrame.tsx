// SPDX-License-Identifier: Apache-2.0
// A synced folder's README below its list, as GitHub shows a directory's, and Add a README where it has none (SPEC §27).

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { renameFileOf } from "../folders";
import { uploadDoc } from "../upload";
import { contentBase, READING_SANDBOX } from "../viewer/frameMode";
import { retargetOutboundLinks } from "../viewer/outboundLinks";
import { kindOf } from "../workspace/spaces";
import { README_WORDS, readmeOf, readmeWaiting } from "../workspace/sync";
import type { DocMeta, FolderMeta } from "../types";
import { useToast } from "./Toast";
import { headOf } from "./UsePanel";

/** How tall the frame may grow, its page scrolling inside it beyond that. */
const MAX_HEIGHT = "80vh";

/**
 * Below a synced folder's list: the README its pointer names, framed, or,
 * for the folder's editors while it has none, a way to add one. Nothing in a
 * folder outside every connected tree, nor in a Templates or Design systems
 * folder, whose items are directories (O2, N4).
 */
export function FolderReadme({ folder, docs, editor }: { folder: FolderMeta; docs: readonly DocMeta[]; editor: boolean }) {
  const pointed = folder.readme ? (docs.find((d) => d.docId === folder.readme) ?? null) : null;
  const readme = readmeOf(folder, pointed);
  if (readme) return <ReadmeFrame doc={readme} />;
  if (!editor || !folder.sync?.root || !folder.sync.conn || kindOf(folder) !== "document" || readmeWaiting(folder, docs)) return null;
  return <AddReadme folder={folder} />;
}

/**
 * A README's current version as the viewer serves it (UsePanel.tsx `headOf`),
 * in the reading frame's sandbox: no script, ever, and its links opening
 * beside it (outboundLinks.ts `retargetOutboundLinks`), put back as the
 * author wrote them when it goes. Its height follows its page's on load, up
 * to `MAX_HEIGHT`.
 */
export function ReadmeFrame({ doc }: { doc: DocMeta }) {
  const [src, setSrc] = useState<string | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const restore = useRef<(() => void) | null>(null);

  useEffect(() => {
    let live = true;
    void headOf(doc.docId).then((head) => {
      if (live) setSrc(head ? `${contentBase(doc.docId, head.version)}${head.entry}` : null);
    });
    return () => {
      live = false;
    };
  }, [doc.docId, doc.currentVersion]);

  useEffect(
    () => () => {
      restore.current?.();
      restore.current = null;
    },
    [],
  );

  const loaded = () => {
    restore.current?.();
    restore.current = null;
    const page = frame.current?.contentDocument;
    if (!page?.documentElement) return;
    restore.current = retargetOutboundLinks(page);
    setHeight(page.documentElement.scrollHeight);
  };

  if (!src) return null;
  return (
    <section className="folder-readme">
      <h2 className="folder-readme-name">
        <Link to={`/d/${doc.docId}`}>{doc.fileName}</Link>
      </h2>
      <iframe
        ref={frame}
        className="folder-readme-frame"
        title={doc.fileName}
        sandbox={READING_SANDBOX}
        src={src}
        onLoad={loaded}
        style={{ ...(height !== null ? { height: `${height}px` } : {}), maxHeight: MAX_HEIGHT }}
      />
    </section>
  );
}

/**
 * Add a README: `README.md`, titled with the folder's name and starting
 * with it as a heading, uploaded into the folder, then given that file name,
 * which a title alone wouldn't give it. The next pass points the folder at
 * it; meanwhile nothing more is offered (`readmeWaiting`).
 */
function AddReadme({ folder }: { folder: FolderMeta }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  if (added) return null;
  const add = async () => {
    setBusy(true);
    try {
      const file = new File([`# ${folder.name}\n`], "README.md", { type: "text/markdown" });
      const made = await uploadDoc(file, { title: folder.name, folderId: folder.folderId });
      await renameFileOf(made.docId, "README.md");
      setAdded(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <p className="folder-readme-none">
      <span>{README_WORDS.none}</span>
      <button type="button" className="btn btn-sm" disabled={busy} aria-busy={busy} onClick={() => void add()}>
        {README_WORDS.add}
      </button>
    </p>
  );
}
