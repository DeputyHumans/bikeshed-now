// SPDX-License-Identifier: Apache-2.0
// MCP schemas for the shared permission and folder management operations (SPEC §19).

import type { ToolDefinition } from "./tools";
import { getAccess, setAccess, setFolderVisibility, setVisibility, organizeFolder, ManagementError } from "../lib/management";
import { listTrash, restoreDocument, restoreFolder, trashDocument, trashFolder } from "../lib/trash";
import { ROLES } from "../lib/access";
import { AGENTS_RULE_ACCESS } from "../lib/agentsRule";

const id = { type: "string", description: "The document or folder id." };
const docId = { type: "string", description: "The document id." };
const folderId = { type: "string", description: "The folder id." };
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
    description: "Who owns this document and who has access, for anyone it is shared with by name, team or folder: its grants, visibility, link and expiry, `inheritedReach` (folders above whose link or public level lets more people read it), `placements` (folders other people filed it in) and `may`, what you may change.",
    inputSchema: { type: "object", required: ["id"], properties: { id: docId } },
    run: (ctx, args) => getAccess(ctx, "document", value(args, "id")),
  },
  {
    name: "set_document_access",
    description: "Grant, revoke or change direct roles on this document. Its owner changes any grant; its editors and approvers, while `reshare` is on, any grant but the owner's, up to their own role (`may` in get_document_access). " + AGENTS_RULE_ACCESS + " Newly effective readers are invited when email is on, once. Inherited grants change at their source; a folder's people are given access by filing it there with move_document. `reshare` false, its owner's alone, keeps sharing to the owner.",
    inputSchema: { type: "object", required: ["id"], properties: { id: docId, ...delta, reshare: { type: "boolean", description: "Its owner's: whether its editors and approvers may share it. On unless turned off." } } },
    run: (ctx, args) => setAccess(ctx, "document", value(args, "id"), args),
  },
  {
    name: "get_folder_access",
    description: "Owner-only: inspect this folder's complete direct and inherited grants and effective membership, its own visibility, expiry and sharing URL, and `inheritedReach` from the folders above it.",
    inputSchema: { type: "object", required: ["id"], properties: { id: folderId } },
    run: (ctx, args) => getAccess(ctx, "folder", value(args, "id")),
  },
  {
    name: "set_folder_access",
    description: "Owner-only: grant, revoke or change direct roles on this folder, and so on everything in it. " + AGENTS_RULE_ACCESS + " Newly effective readers are invited when email is on, once. Inherited grants change at their source.",
    inputSchema: { type: "object", required: ["id"], properties: { id: folderId, ...delta } },
    run: (ctx, args) => setAccess(ctx, "folder", value(args, "id"), args),
  },
  {
    name: "set_document_visibility",
    description: "Owner-only: change a document's visibility, open editing or expiry, including on one past its date. " + AGENTS_RULE_ACCESS + " Private turns open editing off. When the date passes it becomes private within the hour and the date is cleared: its link stops working, open editing goes off, and the people it is shared with, by name or through a folder, keep it; nothing is deleted. Returns the sharing URL, with an unlisted key.",
    inputSchema: { type: "object", required: ["id"], properties: {
      id: docId, visibility: { type: "string", enum: ["private", "unlisted", "public"] },
      publicEdit: { type: "boolean" }, expiresAt: { type: ["number", "null"], description: "Future epoch milliseconds, or null to clear." },
    } },
    run: (ctx, args) => setVisibility(ctx, value(args, "id"), args),
  },
  {
    name: "set_folder_visibility",
    description: "Owner-only: change a folder's visibility or expiry. " + AGENTS_RULE_ACCESS + " A folder's link or public level opens EVERYTHING beneath it to read, without an account: its subfolders, documents filed there later, and documents other people own or that are private on their own. Tell your person that before you widen it. When its date passes it becomes private within the hour and the date is cleared: members keep their access. Making it private and then unlisted again revokes every old link. Returns the sharing URL, with an unlisted key.",
    inputSchema: { type: "object", required: ["id"], properties: {
      id: folderId, visibility: { type: "string", enum: ["private", "unlisted", "public"] },
      expiresAt: { type: ["number", "null"], description: "Future epoch milliseconds, or null to clear." },
    } },
    run: (ctx, args) => setFolderVisibility(ctx, value(args, "id"), args),
  },
  {
    name: "rename_folder",
    description: "Rename a folder you can edit. Its id and contents stay the same.",
    inputSchema: { type: "object", required: ["id", "name"], properties: { id: folderId, name: { type: "string", description: "The new name, up to 120 characters." } } },
    run: (ctx, args) => organizeFolder(ctx, value(args, "id"), "rename", args),
  },
  {
    name: "move_folder",
    description: "Owner-only: move a folder into a parent you can edit, or to the root with no parent. Its new parent's people, link and public level reach everything in it. " + AGENTS_RULE_ACCESS + " Sends no invitations; a folder cannot move into itself or a descendant.",
    inputSchema: { type: "object", required: ["id"], properties: { id: folderId, parent: { type: "string", description: "Destination folder id. OMIT to move to the root." } } },
    run: (ctx, args) => organizeFolder(ctx, value(args, "id"), "move", args),
  },
  {
    name: "delete_folder",
    description: "Owner-only: move a folder to the Trash with everything in it, other people's documents included. Until restored, each item is its owner's alone and read-only, and each owner can restore their own with restore_from_trash; what is not restored is deleted forever 30 days later.",
    inputSchema: { type: "object", required: ["id"], properties: { id: folderId } },
    run: (ctx, args) => trashFolder(ctx, value(args, "id")),
  },
  {
    name: "trash_document",
    description: "Owner-only: move a document to the Trash. Until restore_from_trash brings it back it is yours alone and read-only, and its links, public page and grants stop working for everyone else; 30 days later it is deleted forever, with its versions and feedback. No tool deletes anything forever: a person can, sooner, in the browser with a code emailed to them.",
    inputSchema: { type: "object", required: ["id"], properties: { id: docId } },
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
    description: "What is in your Trash, in every space: the documents, templates, design systems and folders you own, newest first, each with when it will be deleted forever unless restored. Restore a template or a design system with kind document. Someone else's document that went with your folder is in their Trash, not yours; a superadmin's also lists every built-in in the Trash.",
    inputSchema: { type: "object", properties: {} },
    run: (ctx) => listTrash(ctx),
  },
];
