// SPDX-License-Identifier: Apache-2.0
// A synced folder's README below its list, as GitHub shows a directory's, and Add a README where it has none (SPEC §27).

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth";
import { renameFileOf } from "../folders";
import { uploadDoc } from "../upload";
import { contentBase, READING_SANDBOX, type FrameMode } from "../viewer/frameMode";
import { attachOutboundLinks, follow } from "../viewer/outboundLinks";
import { asksSyncedLinks, followsGitHubAnchors, useSyncedLinks } from "../viewer/useSyncedLinks";
import { kindOf } from "../workspace/spaces";
import { README_WORDS, readmeOf, readmeWaiting } from "../workspace/sync";
import type { DocMeta, FolderMeta } from "../types";
import { useToast } from "./Toast";
import { headOf, type Head } from "./UsePanel";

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
  // One frame per document: a pointer that moves to another starts afresh, so no address ever mixes one's id with the other's version.
  if (readme) return <ReadmeFrame key={readme.docId} doc={readme} />;
  if (!editor || !folder.sync?.root || !folder.sync.conn || kindOf(folder) !== "document" || readmeWaiting(folder, docs)) return null;
  return <AddReadme folder={folder} />;
}

/**
 * A README's current version as the viewer serves it (UsePanel.tsx `headOf`),
 * in the reading frame's sandbox: no script, ever. Its links work as the
 * viewer's do, through the same functions (viewer/useSyncedLinks.ts,
 * outboundLinks.ts): a relative link to another synced page, as the server
 * answered for this signed-in reader, goes there in the app through the
 * router; one to a file on GitHub, or anywhere else off the page, opens
 * beside it; in a Markdown README a GitHub-style anchor scrolls the frame
 * to its heading. Where the frame hears no clicks, each such link's href,
 * target and rel are set while it is shown and put back as the author wrote
 * them when the page reloads or the frame goes, as in the viewer, so nothing
 * reaches the README's bytes. Its height follows its page's on every load,
 * shorter or taller, up to `MAX_HEIGHT`.
 */
export function ReadmeFrame({ doc }: { doc: DocMeta }) {
  const { user, gate } = useAuth();
  const navigate = useNavigate();
  // Read at click time, so a new navigate never re-attaches the links.
  const go = useRef(navigate);
  go.current = navigate;
  const [head, setHead] = useState<Head | null>(null);
  const [page, setPage] = useState<{ doc: Document; epoch: number } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let live = true;
    setPage(null);
    void headOf(doc.docId).then((found) => {
      if (live) setHead(found);
    });
    return () => {
      live = false;
    };
  }, [doc.docId, doc.currentVersion]);

  const mode: FrameMode | null = head ? { kind: "reading", versionId: head.version, draft: false, sandboxed: true } : null;
  const resolve = useSyncedLinks({
    enabled: mode !== null && asksSyncedLinks({ signedIn: gate === "ready" && Boolean(user), sync: doc.sync, mode }),
    account: user?.uid ?? null,
    docId: doc.docId,
    version: head?.version ?? null,
    doc: page?.doc ?? null,
    epoch: page?.epoch ?? 0,
  });
  const githubAnchors = head?.format !== undefined && followsGitHubAnchors({ sync: doc.sync, format: head.format });

  // Again whenever the server's answer arrives, as the viewer's layer does; its cleanup puts back whatever it set.
  useEffect(() => {
    if (!page) return;
    return attachOutboundLinks(page.doc, (url) => follow(url, go.current), resolve, { githubAnchors });
  }, [page, resolve, githubAnchors]);

  // Each load, its page's own height: a page never measures shorter than the frame showing it, so the frame is let down to nothing
  // first, and set on the element alone, never through state React would leave stale. The cap stays in the style below.
  const loaded = () => {
    const el = frame.current;
    const shown = el?.contentDocument;
    if (!el || !shown?.documentElement) return;
    setPage((was) => ({ doc: shown, epoch: (was?.epoch ?? 0) + 1 }));
    el.style.height = "0px";
    el.style.height = `${shown.documentElement.scrollHeight}px`;
  };

  if (!head) return null;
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
        src={`${contentBase(doc.docId, head.version)}${head.entry}`}
        onLoad={loaded}
        style={{ maxHeight: MAX_HEIGHT }}
      />
    </section>
  );
}

/** What went wrong, as the server said it. */
const wordsOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Add a README: `README.md`, titled with the folder's name and starting
 * with it as a heading, uploaded into the folder, then given that file name,
 * which a title alone wouldn't give it. The next pass points the folder at
 * it; meanwhile nothing more is offered (`readmeWaiting`). A document the
 * server won't give the name stays as it was made, and the person is told
 * why, in the server's words, to rename it from its menu.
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
      // It is made: whatever the name, it stays, and it can be renamed from its menu.
      setAdded(true);
      await renameFileOf(made.docId, "README.md").catch((error: unknown) => toast.error(README_WORDS.unnamed(wordsOf(error))));
    } catch (error) {
      toast.error(wordsOf(error));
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
