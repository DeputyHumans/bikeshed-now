// SPDX-License-Identifier: Apache-2.0
// The folder tools: where a document is filed, and moving or renaming it (SPEC §13, §19).

import { AGENTS_RULE } from "../../lib/agentsRule";
import {
  canEdit,
  canEditFolder,
  canManageSharing,
  canReadFolder,
  isTrashed,
  type FolderAclData,
} from "../../lib/acl";
import { listReach } from "../../lib/reach";
import { isPlatformRoot, maintainsPlatform } from "../../lib/platform";
import { filedIn, firstPeople, folderAudience } from "../../lib/audience";
import { eventActor } from "../../lib/events";
import { createFolderRecord, kindOf, kindOfSpace, persistDocMembership, resolveFolderTarget, SPACE_NAME } from "../../lib/folders";
import { renameDocument, TITLE_LIMIT } from "../../lib/rename";
import { refuseDocumentNamesake, refuseSyncedName } from "../../lib/management";
import * as admin from "firebase-admin";
import { bucketName } from "../../config";
import { changeAddress, isAddressRefusal, TAKEN, type AddressState, type ClaimBucket } from "../../lib/address";
import { setFolderDesign } from "../../lib/design/apply";
import { safeSegment } from "../../lib/http";
import {
  FOLDER_LIMIT,
  str,
  asArray,
  folderPath,
  whereAndWho,
  loadDoc,
  refuseIfFrozen,
  withReaderAddress,
  designChoice,
} from "./shared";
import type { ToolDefinition } from "./shared";

export const FOLDER_TOOLS: ToolDefinition[] = [
  {
    name: "list_folders",
    description:
      "List every folder you can see, each with its full path and how many people can read it. " +
      "Filing a document in a folder shares it with all of them: get_folder says who they are. " +
      "Use an id as the `folder` argument to publish_document or move_document.",
    inputSchema: { type: "object", properties: {} },
    async run(ctx) {
      const snap = await ctx.db
        .collection("folders")
        .where("members", "array-contains", ctx.caller.emailLower)
        .orderBy("createdAt", "desc")
        .limit(FOLDER_LIMIT + 1)
        .get();
      // A trashed folder is listed by list_trash, never as a place to put anything.
      const page = snap.docs.slice(0, FOLDER_LIMIT).filter((d) => !isTrashed(d.data()));
      const nameOf = new Map(page.map((d) => [d.id, String(d.data().name ?? d.id)]));

      // A Built in folder, the platform's (§26): filing into it publishes to every account it opens to.
      const platformRoots = new Set(page.filter((d) => isPlatformRoot(d.data())).map((d) => d.id));
      const folders = page.map((d) => {
        const v = d.data();
        const name = String(v.name ?? d.id);
        const root = asArray(v.ancestors)[0] ?? d.id;
        return {
          id: d.id,
          name,
          // Which space it is in: only that space's items may be filed in it (§26).
          space: SPACE_NAME[kindOf(v)],
          parent: typeof v.parentId === "string" ? v.parentId : null,
          path: folderPath(asArray(v.ancestors), name, nameOf),
          // Read access and write access differ here: a folder shared with you
          // as a viewer is one you can see and cannot file into.
          canWrite: canEditFolder(
            v as FolderAclData,
            ctx.caller.uid,
            ctx.caller.emailLower,
          ),
          // A count, not the people: two hundred folders of names would flood
          // the context. get_folder names them for the one you are about to use.
          readers: new Set(asArray(v.members)).size,
          shared: new Set(asArray(v.members)).size > 1,
          ...(platformRoots.has(root) ? { builtIn: true } : {}),
        };
      });
      // Sorted by path so the listing reads as a tree, and compared by code
      // unit rather than by locale so two callers get the same order.
      folders.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
      return { folders, truncated: snap.docs.length > FOLDER_LIMIT };
    },
  },

  {
    name: "get_folder",
    description:
      "Who can read one folder, and so who can read anything filed in it: everyone by email (the first 25, then a count), " +
      "who can edit, the teams it is shared with, named only for teams you are in, and `throughFolders` when a link or a public level opens it to people beyond them. " +
      "Nobody is emailed when a document is filed, so tell the person who will be able to read it before you file it here. " +
      "With `k`, a folder shared with you by link instead lists one level of what it holds, to read: its subfolders and documents.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The folder id, from list_folders or a /folder/<id> link." },
        k: {
          type: "string",
          description: "Only for a folder you are not a member of: the key from its link, the value after ?k=. Omit it for a public folder.",
        },
      },
    },
    async run(ctx, args) {
      const id = str(args, "id");
      const snap = safeSegment(id) ? await ctx.db.collection("folders").doc(id).get() : null;
      // A folder the caller may not read answers as one that does not exist —
      // unless its link or public level opens it, which lists what it holds and
      // nothing about who else can read it (SPEC §17 "A folder's reach").
      if (!snap?.exists || !canReadFolder(snap.data() as FolderAclData, ctx.caller.uid, ctx.caller.emailLower)) {
        const listing = snap?.exists ? await listReach(ctx.db, id, str(args, "k") || null) : null;
        if (listing && "open" in listing) {
          const k = str(args, "k");
          return {
            ...listing.open,
            viaLink: true,
            readOnly: "Read the documents with get_document, passing the same k. A folder's link lets you read and nothing else.",
            documents: listing.open.documents.map((d) => withReaderAddress({ ...d }, { id: d.docId, address: d.address }, undefined, k || undefined)),
          };
        }
        if (listing && "ended" in listing) throw new Error(`the link to folder "${listing.ended.name}" has stopped working`);
        throw new Error(`no folder with id "${id}"`);
      }
      const v = snap.data() ?? {};
      const [paths, audience] = await Promise.all([
        filedIn(ctx.db, ctx.caller, [id]),
        folderAudience(ctx.db, ctx.caller, snap),
      ]);
      const editors = firstPeople(v.editorMembers);
      return {
        id,
        name: String(v.name ?? id),
        path: paths.get(id)?.path ?? String(v.name ?? id),
        owner: String(v.ownerEmail ?? ""),
        ...audience,
        editors: editors.people,
        moreEditors: editors.more,
        canWrite: canEditFolder(v as FolderAclData, ctx.caller.uid, ctx.caller.emailLower),
      };
    },
  },

  {
    name: "create_folder",
    description:
      "Create a folder, optionally inside one you can already write to. Returns its id.",
    inputSchema: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", description: "Up to 120 characters." },
        parent: {
          type: "string",
          description: "Folder id to create it inside. Omit for the root of its space.",
        },
        space: {
          type: "string",
          enum: ["documents", "templates", "designs"],
          description:
            "Which space the folder belongs to: documents (the default), templates or designs. A folder inside another is in its parent's space; " +
            "anything filed in a folder must be of its space.",
        },
      },
    },
    async run(ctx, args) {
      const name = str(args, "name");
      if (!name || name.length > 120) {
        throw new Error("folder name is required (up to 120 characters)");
      }
      const space = kindOfSpace(args.space);
      if (space && typeof space === "object") throw new Error(space.error);
      const parent = await resolveFolderTarget(ctx.db, args.parent, ctx.caller, space ?? undefined);
      if (!parent.ok) throw new Error(parent.error);
      // Only inside a synced tree, whose marker the parent read already carries (SPEC §27).
      if (parent.marker && parent.id) await refuseSyncedName(ctx.db, name, parent.id);
      return createFolderRecord(ctx.db, ctx.caller, name, parent, space ?? "document");
    },
  },

  {
    name: "set_folder_design",
    description:
      "Set the design system that documents filed in a folder of documents are dressed in, or clear it with design \"none\". " +
      "Its subfolders inherit it, from the nearest folder that sets one, the way sharing is inherited, so a team sets its house style once where its documents live. " +
      "A document published into it without a design of its own takes this one. Documents already in it keep their look: offer to restyle them with update_document design. " +
      "Owners and editors of the folder; only a folder of documents carries a design." + " " + AGENTS_RULE,
    inputSchema: {
      type: "object",
      required: ["folder", "design"],
      properties: {
        folder: { type: "string", description: "The folder id, from list_folders." },
        design: { type: "string", description: 'A design system\'s id, from list_templates, or "none" to clear it.' },
      },
    },
    async run(ctx, args) {
      const result = await setFolderDesign(ctx.db, ctx.caller, args.folder, designChoice(args.design) ?? null);
      if ("status" in result) throw new Error(result.error);
      return result;
    },
  },

  {
    name: "move_document",
    description:
      "Move a document you own into a folder. OMIT `folder` to move it out to the workspace root. " +
      "Moving it changes who can read it, so only its owner may, and the result says who can now (`access`).",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document id." },
        folder: {
          type: "string",
          description:
            "Destination folder id, from list_folders. OMIT this argument to move the document to the workspace root.",
        },
      },
    },
    async run(ctx, args) {
      const { id, ref, data } = await loadDoc(ctx, str(args, "id"));
      // Moving a document changes who can read it: the destination folder's
      // members become its members, and its link and public level reach it.
      // So it is the owner's, as sharing is: an editor who could file the
      // owner's document into their own folder could then share or publish
      // that folder (SPEC §13, §19).
      if (!canManageSharing(data, ctx.caller.emailLower) && !(await maintainsPlatform(ctx.db, ctx.caller.emailLower, data.folderId))) {
        throw new Error("only its owner can move that document: moving it changes who can read it");
      }
      refuseIfFrozen(data);

      const target = await resolveFolderTarget(ctx.db, args.folder, ctx.caller, kindOf(data));
      if (!target.ok) throw new Error(target.error);
      // Only a document with a file name, into a synced folder, whose marker the target read carries (SPEC §27).
      if (target.marker && target.id && typeof data.fileName === "string" && data.fileName !== "") {
        await refuseDocumentNamesake(ctx.db, data.fileName, target.id, ref.id);
      }

      // persistDocMembership, not a bare field write: a document's effective
      // membership is its own grants unioned with its folder's, so moving it
      // between folders changes who can read it. The presence mirror and the
      // public projection are recomputed in the same call, which is the whole
      // reason that helper exists.
      const fromFolder = typeof data.folderId === "string" ? data.folderId : null;
      await persistDocMembership(
        ctx.db,
        ref,
        () => ({ folderId: target.id }),
        () =>
          fromFolder === target.id
            ? []
            : [{ type: "doc.moved", audience: "editors", actor: eventActor(ctx.actor), data: { from: fromFolder, to: target.id } }],
      );
      // `folder` stays the id, as before: an installed CLI prints it.
      return withReaderAddress(
        { id, folder: target.id, ...(await whereAndWho(ctx, id)) },
        { id, data },
      );
    },
  },

  {
    name: "rename_document",
    description:
      "Change a document's title, its address, or both. The title is the name the workspace lists it under, and whoever may edit may change it. " +
      "The address is the part of its link after /d/: only its owner may change it, to one no other document holds, and a document has up to 10 in its life. " +
      "Its id never changes, and every address it has had still reaches it unless its owner retires that one, so links already sent keep working. " +
      "An HTML document's own <title> is part of its content and stays as written; link previews still show that one.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document: its id, or any address it has." },
        title: { type: "string", description: "The new title, up to 200 characters. Optional." },
        address: {
          type: "string",
          description:
            "The new address, its owner's alone: lowercase letters, digits and hyphens between them, up to 60 characters. Its own id moves it back there. Optional.",
        },
      },
    },
    async run(ctx, args) {
      const asksTitle = args.title !== undefined;
      const asksAddress = args.address !== undefined;
      if (!asksTitle && !asksAddress) throw new Error("send title, address or both");
      // Whoever may edit may retitle, as in the workspace list, which takes no
      // link key either (POST /organize); the address is the owner's alone.
      const { id, ref, snap, data, proof } = await loadDoc(ctx, str(args, "id"));
      if (asksTitle && !canEdit(data, ctx.caller, proof)) throw new Error("you cannot rename that document");
      refuseIfFrozen(data);
      // Both are checked before either changes, so a refusal changes nothing.
      const title = typeof args.title === "string" ? args.title.trim() : "";
      if (asksTitle && (!title || title.length > TITLE_LIMIT)) throw new Error(`title is required (up to ${TITLE_LIMIT} characters)`);
      let aliases: AddressState["aliases"] | undefined;
      if (asksAddress) {
        const moved = await changeAddress({
          db: ctx.db,
          bucket: admin.storage().bucket(bucketName()) as unknown as ClaimBucket,
          caller: ctx.caller,
          actor: ctx.actor,
          found: { id, ref, snap },
          address: args.address,
        });
        if (isAddressRefusal(moved)) {
          throw new Error(moved.error === TAKEN ? `the address ${String(args.address)} is taken: choose another` : moved.error);
        }
        aliases = moved.aliases;
      }
      const renamed = asksTitle ? await renameDocument(ctx.db, ref, title, ctx.actor) : null;
      if (renamed && "error" in renamed) throw new Error(renamed.error);
      const now = (await ref.get()).data();
      return withReaderAddress(
        { id, title: renamed ? renamed.title : String(now?.title ?? ""), ...(aliases ? { aliases } : {}) },
        { id, data: now },
      );
    },
  },
];
