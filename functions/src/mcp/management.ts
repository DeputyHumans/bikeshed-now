// SPDX-License-Identifier: Apache-2.0
// MCP schemas for the shared permission and folder management operations (SPEC §19).

import type { ToolDefinition } from "./tools";
import { getAccess, setAccess, setFolderVisibility, setVisibility, organizeFolder, ManagementError } from "../lib/management";
import { listTrash, restoreDocument, restoreFolder, trashDocument, trashFolder } from "../lib/trash";
import { ROLES } from "../lib/access";

const id = { type: "string", description: "The document or folder id." };
const delta = {
  add: { type: "array", items: { type: "object", required: ["principal", "role"], properties: {
    principal: { type: "string", description: "An email address, team:<id>, or the folder:<id> of a folder it is filed in (to change or remove, never add)." }, role: { type: "string", enum: [...ROLES] },
  } } },
  remove: { type: "array", items: { type: "string" }, description: "Direct principals to remove; inherited grants remain until changed at their source." },
};
const value = (args: Record<string, unknown>, key: string) => typeof args[key] === "string" ? (args[key] as string).trim() : "";

export const MANAGEMENT_TOOLS: ToolDefinition[] = [
  {
    name: "get_document_access",
    description: "Who owns this document and who has access, for anyone it is shared with by name, team or folder: its direct and inherited grants, effective membership, visibility, open editing, expiry and sharing URL, `inheritedReach` (every folder above whose link or public level lets people beyond its members read it), `placements` (folders other people filed it in, by whom, and what their people get there), `reshare` (whether its editors and approvers may share it), and `may`: what you may change. No source bytes.",
    inputSchema: { type: "object", required: ["id"], properties: { id } },
    run: (ctx, args) => getAccess(ctx, "document", value(args, "id")),
  },
  {
    name: "set_document_access",
    description: "Grant, revoke or change direct roles on this document. Its owner changes any grant; its editors and approvers, while `reshare` is on, any grant but the owner's, up to their own role (see `may` in get_document_access). Ask your person before you give anyone access. Newly effective readers receive invitations when email is enabled; repeated grants do not resend. Inherited grants must be changed at their source; a folder's people are given access by filing it there with move_document. `reshare`, its owner's alone, false keeps sharing to the owner. Returns resulting access.",
    inputSchema: { type: "object", required: ["id"], properties: { id, ...delta, reshare: { type: "boolean", description: "Its owner's: whether its editors and approvers may share it. On unless turned off." } } },
    run: (ctx, args) => setAccess(ctx, "document", value(args, "id"), args),
  },
  {
    name: "get_folder_access",
    description: "Owner-only: inspect this folder's complete direct and inherited grants and effective membership, its own visibility, expiry and sharing URL, and `inheritedReach` from the folders above it.",
    inputSchema: { type: "object", required: ["id"], properties: { id } },
    run: (ctx, args) => getAccess(ctx, "folder", value(args, "id")),
  },
  {
    name: "set_folder_access",
    description: "Owner-only: grant, revoke or change direct roles on this folder. Newly effective readers receive invitations when email is enabled; repeated grants do not resend. Inherited grants must be changed at their source. Returns resulting access.",
    inputSchema: { type: "object", required: ["id"], properties: { id, ...delta } },
    run: (ctx, args) => setAccess(ctx, "folder", value(args, "id"), args),
  },
  {
    name: "set_document_visibility",
    description: "Owner-only: change visibility, open editing and/or expiry, including on a document past its date. Omitted fields stay unchanged; expiresAt null clears expiry. Private disables open editing. When the date passes the document becomes private within the hour and the date is cleared: its link stops working, open editing goes off, and the people shared with by name keep it; nothing is deleted. Returns the usable sharing URL, including an unlisted key. Provide at least one setting.",
    inputSchema: { type: "object", required: ["id"], properties: {
      id, visibility: { type: "string", enum: ["private", "unlisted", "public"] },
      publicEdit: { type: "boolean" }, expiresAt: { type: ["number", "null"], description: "Future epoch milliseconds, or null to clear." },
    } },
    run: (ctx, args) => setVisibility(ctx, value(args, "id"), args),
  },
  {
    name: "set_folder_visibility",
    description: "Owner-only: change a folder's visibility and/or expiry. A folder's link or public level opens EVERYTHING beneath it to read, without an account: its subfolders, documents filed there later, and documents other people own or that are private on their own. Tell the person that before you widen it. When its date passes the folder becomes private within the hour and the date is cleared, which ends only the link or public level: members keep their access and nothing is frozen. Omitted fields stay unchanged; expiresAt null clears it; making it private and then unlisted again revokes every old link. Returns the sharing URL, including an unlisted key. Provide at least one setting.",
    inputSchema: { type: "object", required: ["id"], properties: {
      id, visibility: { type: "string", enum: ["private", "unlisted", "public"] },
      expiresAt: { type: ["number", "null"], description: "Future epoch milliseconds, or null to clear." },
    } },
    run: (ctx, args) => setFolderVisibility(ctx, value(args, "id"), args),
  },
  {
    name: "rename_folder",
    description: "Rename a folder you can edit. Its id and contents stay the same.",
    inputSchema: { type: "object", required: ["id", "name"], properties: { id, name: { type: "string", description: "The new name, up to 120 characters." } } },
    run: (ctx, args) => organizeFolder(ctx, value(args, "id"), "rename", args),
  },
  {
    name: "move_folder",
    description: "Move a folder you can edit into a parent you can edit. OMIT parent for the root. Recomputes inherited access throughout the subtree; sends no invitations. A folder cannot move into itself or a descendant.",
    inputSchema: { type: "object", required: ["id"], properties: { id, parent: { type: "string", description: "Destination folder id. OMIT to move to the root." } } },
    run: (ctx, args) => organizeFolder(ctx, value(args, "id"), "move", args),
  },
  {
    name: "delete_folder",
    description: "Owner-only: move a folder to the Trash with everything in it, other people's documents included. Nothing is deleted yet: it and its contents become their owners' alone and read-only until restored, and each owner can restore their own with restore_from_trash. Whatever is not restored is deleted forever 30 days later. Returns the batch and how many folders and documents went.",
    inputSchema: { type: "object", required: ["id"], properties: { id } },
    run: (ctx, args) => trashFolder(ctx, value(args, "id")),
  },
  {
    name: "trash_document",
    description: "Owner-only: move a document to the Trash. Nothing is deleted yet: until it is restored it is yours alone and read-only, and its link, any folder's link, its public page and every grant stop working for everyone else. Unless it is restored it is deleted forever 30 days later, with its versions and feedback. Returns the batch. Bring it back with restore_from_trash. No tool deletes anything forever: a person can, sooner, only in the browser with a code emailed to them.",
    inputSchema: { type: "object", required: ["id"], properties: { id } },
    run: (ctx, args) => trashDocument(ctx, value(args, "id")),
  },
  {
    name: "restore_from_trash",
    description: "Owner-only, and for a built-in any superadmin: bring a document or folder of yours back from the Trash, with every grant it had. It returns to the folder it was in while that folder exists and is not in the Trash itself, otherwise to your root. A folder brings back what went to the Trash with it. Returns where it went (folderId or parentId; null is the root).",
    inputSchema: { type: "object", required: ["id", "kind"], properties: { id, kind: { type: "string", enum: ["document", "folder"], description: "What `id` names; list_trash says, for each item." } } },
    run: async (ctx, args) => {
      const kind = value(args, "kind");
      if (kind !== "document" && kind !== "folder") throw new ManagementError(400, 'kind must be "document" or "folder"');
      return kind === "folder" ? restoreFolder(ctx, value(args, "id")) : restoreDocument(ctx, value(args, "id"));
    },
  },
  {
    name: "list_trash",
    description: "What is in your Trash, one for every space: the documents, templates, design systems and folders you own that are in it, newest first, each with the space it is in (space: Documents, Templates or Design systems; a template or a design system is restored with kind document), when it went (trashedAt, epoch ms), when it will be deleted forever unless restored (deletesAt, epoch ms), the folder it went with if it went with one (with), the folder it was in (was), its batch, and whether it is built in (builtIn: filed in a Built in folder, or one of those folders). Someone else's document that went with your folder is in their Trash, not yours. A superadmin's Trash also lists every built-in in the Trash, whoever owns it.",
    inputSchema: { type: "object", properties: {} },
    run: (ctx) => listTrash(ctx),
  },
];
