// SPDX-License-Identifier: Apache-2.0
// "Make a template from this…": an as-is copy in Templates, or a general one your agent makes (SPEC §26).

import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { templateFromHandoff } from "../agent/handoff";
import { useSendToAgent } from "../agent/send";
import { copyAsTemplate } from "../templates";
import { FolderPicker } from "./FolderPicker";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import type { FolderMeta } from "../types";

export function MakeTemplateDialog({
  doc,
  folders,
  onClose,
}: {
  /** `address` is its address now, for the link an agent is sent; absent means its id. */
  doc: { id: string; address?: string; title: string; version?: string; linkKey?: string };
  folders: readonly FolderMeta[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const send = useSendToAgent();
  const [folderId, setFolderId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    setBusy(true);
    try {
      const made = await copyAsTemplate(doc.id, folderId, doc.linkKey);
      onClose();
      navigate(`/d/${made.docId}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Make a template from “${doc.title}”`} onClose={onClose}>
      <section className="make-template-choice" aria-labelledby="make-template-copy">
        <h3 id="make-template-copy">Copy it as a template</h3>
        <p className="field-hint">
          {/* Said before the copy, because a template is made to be used by other people. */}
          Its words, names and numbers go to everyone who uses it.
        </p>
        <FolderPicker space="template" folders={folders} value={folderId} onChange={setFolderId} label="Put the template in" />
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: "var(--s-3)" }}
          disabled={busy}
          aria-busy={busy}
          onClick={() => void copy()}
        >
          Copy it as a template
        </button>
      </section>
      <section className="make-template-choice" aria-labelledby="make-template-agent">
        <h3 id="make-template-agent">Have your agent make a general template from it</h3>
        <p className="field-hint">
          It replaces the real people, figures and addresses with made-up ones, and asks you who should see it.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            send(
              templateFromHandoff({
                origin: window.location.origin,
                item: { id: doc.id, address: doc.address, title: doc.title, kind: "document", version: doc.version, linkKey: doc.linkKey },
              }),
            );
            onClose();
          }}
        >
          Send to your agent
        </button>
      </section>
    </Modal>
  );
}
