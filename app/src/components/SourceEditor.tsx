// SPDX-License-Identifier: Apache-2.0
// A design system's source files, and anyone's instructions for agents, in the editor that edits documents (SPEC §25, §26).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { noteSections } from "../annotation/authoredOpen";
import { captureAssetTags } from "../annotation/highlighter";
import {
  previewSourceEdit,
  readSourceFile,
  refusalWords,
  saveSourceFile,
  sentence,
  SOURCE_LABEL,
  type SourceFile,
  type SourcePath,
  type SourcePreview,
  type VersionResult,
} from "../designs";
import type { FrameMode } from "../viewer/frameMode";
import { useInlineEditor } from "../viewer/useInlineEditor";
import { EditToolbar } from "../wysiwyg/EditToolbar";
import { Modal } from "./Modal";

/**
 * Not a second editor: the inline editor and its toolbar (ADR 0007), over the
 * page the server renders a file as, saved back through the server's own
 * Markdown serializer (`POST /design` `op: "file"` and `"file-save"`). What
 * differs from editing a document, and only this:
 *
 *   - It saves when Save is pressed, as one new version against the version
 *     it opened, and never as the person types: a file has no draft.
 *   - One editor at a time, and no live co-editing. A save against a version
 *     that has moved on, or one a review holds back, is refused, and the edit
 *     stays on screen with the reason.
 *   - A design's DESIGN.md or VOICE.md can be previewed unsaved, as the
 *     design's page, with what its checks found.
 *
 * Both frames are script-free and same-origin, as the editing frame always is.
 * The "Tokens" label on a settings block is the editor's own decoration,
 * stripped by the serializer like the rest (wysiwyg/sourceLabel.ts).
 */

const NOT_YET: FrameMode = { kind: "reading", versionId: "", draft: false, sandboxed: true };

function Findings({ preview }: { preview: SourcePreview }) {
  const findings = preview.checks?.findings ?? preview.findings ?? [];
  if (!preview.error && findings.length === 0) return <p className="field-hint source-findings">Its checks found nothing to fix.</p>;
  return (
    <div className="source-findings" role="status">
      {preview.error ? <p>{sentence(preview.error)}</p> : null}
      {findings.length ? (
        <ul>
          {findings.map((f, i) => (
            <li key={i} data-severity={f.severity}>
              {f.severity === "error" ? "Must fix: " : f.severity === "warning" ? "Worth fixing: " : ""}
              {f.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SourceEditor({
  docId,
  title,
  paths,
  start,
  linkKey,
  onClose,
  onSaved,
}: {
  docId: string;
  title: string;
  /** The files it edits, in tab order: a design's sources as present, or AGENTS.md alone. */
  paths: SourcePath[];
  start: SourcePath;
  linkKey?: string;
  onClose: () => void;
  onSaved: (path: SourcePath, result: VersionResult) => void;
}) {
  const [path, setPath] = useState<SourcePath>(start);
  const [file, setFile] = useState<SourceFile | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<SourcePreview | "loading" | null>(null);
  const previewAsk = useRef(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const [frameDoc, setFrameDoc] = useState<Document | null>(null);
  const [epoch, setEpoch] = useState(0);
  const authoredAssets = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    let live = true;
    setFile(null);
    setFailed(null);
    setFrameDoc(null);
    previewAsk.current += 1;
    setPreview(null);
    readSourceFile(docId, path, linkKey).then(
      (opened) => live && setFile(opened),
      (e: Error) => live && setFailed(e.message),
    );
    return () => {
      live = false;
    };
  }, [docId, path, linkKey]);

  const mode = useMemo<FrameMode>(() => (file ? { kind: "editing", baseVersion: file.version } : NOT_YET), [file]);
  const noteRef = useRef(note);
  noteRef.current = note;
  const saved = useRef<VersionResult | null>(null);
  const saveTo = useCallback(
    async (html: string) => {
      if (!file) throw new Error("The file isn't open yet.");
      try {
        saved.current = await saveSourceFile({ docId, path, baseVersion: file.version, html, note: noteRef.current.trim() || undefined });
      } catch (e) {
        throw new Error(refusalWords(e, "save"));
      }
    },
    [docId, path, file],
  );

  const editor = useInlineEditor({
    mode,
    doc: frameDoc,
    epoch,
    docId,
    authoredAssets,
    onStale: () => {},
    saveTo,
    sourceLabel: SOURCE_LABEL[path],
    markdown: true,
  });

  const onLoad = () => {
    const loaded = frame.current?.contentDocument ?? null;
    if (!loaded) return;
    // Before the editor attaches, as the document frame does: what is here now is authored.
    authoredAssets.current = captureAssetTags(loaded);
    noteSections(loaded);
    setFrameDoc(loaded);
    setEpoch((n) => n + 1);
  };

  const unsaved = editor.saveState === "dirty" || editor.saveState === "error";
  const leave = (then: () => void) => {
    if (unsaved && !window.confirm(`Leave without saving your changes to ${path}?`)) return;
    then();
  };

  const save = async () => {
    if (saving || !frameDoc) return;
    setSaving(true);
    saved.current = null;
    try {
      // A refusal is said in the toolbar's save state, and the edit stays.
      if ((await editor.flushNow()) && saved.current) onSaved(path, saved.current);
    } finally {
      setSaving(false);
    }
  };

  const togglePreview = async () => {
    const ask = ++previewAsk.current;
    if (preview !== null || path === "AGENTS.md") {
      setPreview(null);
      return;
    }
    const html = editor.serialize();
    if (!html) return;
    setPreview("loading");
    const answer = await previewSourceEdit(docId, path, html).catch((e: Error) => ({ error: e.message }) as SourcePreview);
    if (previewAsk.current === ask) setPreview(answer);
  };

  return (
    <Modal
      title={paths.length === 1 && path === "AGENTS.md" ? "Edit instructions for agents" : `Edit “${title}”`}
      full
      onClose={() => leave(onClose)}
      footer={
        <label className="source-note">
          <span className="field-label">Note</span>
          <input
            className="input"
            value={note}
            maxLength={200}
            placeholder="What changed, in one line (optional)"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      }
    >
      <div className="source-bar">
        {paths.length > 1 ? (
          <div className="source-tabs" role="tablist" aria-label="Files">
            {paths.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                className="source-tab"
                aria-selected={p === path}
                onClick={() => (p === path ? undefined : leave(() => setPath(p)))}
              >
                {p}
              </button>
            ))}
          </div>
        ) : null}
        {path !== "AGENTS.md" ? (
          <label className="source-preview-switch">
            <input type="checkbox" checked={preview !== null} disabled={!frameDoc} onChange={() => void togglePreview()} />
            Preview
          </label>
        ) : null}
      </div>
      <EditToolbar
        format="markdown"
        doc={preview === null ? frameDoc : null}
        saveState={editor.saveState}
        saveError={editor.saveError}
        onCommit={() => void save()}
        committing={saving}
        commitDisabled={!frameDoc}
        commitLabel="Save"
        onExit={() => leave(onClose)}
        exitTitle="Close the editor. Nothing is saved until you press Save."
      />
      <div className="source-stage">
        {file ? (
          <iframe
            key={`${path}@${file.version}`}
            ref={frame}
            className="source-frame"
            title={`${path}, being edited`}
            sandbox="allow-same-origin"
            srcDoc={file.html}
            hidden={preview !== null}
            onLoad={onLoad}
          />
        ) : failed ? (
          <p role="alert">{sentence(failed)}</p>
        ) : (
          <span className="skeleton source-skeleton" aria-hidden="true" />
        )}
        {preview === "loading" ? (
          <span className="skeleton source-skeleton" aria-hidden="true" />
        ) : preview ? (
          <>
            {preview.html ? (
              <iframe className="source-frame" title={`Preview of ${title}`} sandbox="allow-same-origin" tabIndex={-1} srcDoc={preview.html} />
            ) : null}
            <Findings preview={preview} />
          </>
        ) : null}
      </div>
    </Modal>
  );
}
