// SPDX-License-Identifier: Apache-2.0
// The folder tools: where a document is filed, and moving or renaming it (SPEC §13, §19).

import { AGENTS_RULE_ACCESS } from "../../lib/agentsRule";
import {
  canEdit,
  canEditFolder,
  canReadFolder,
  isDocEditor,
  isTrashed,
  type FolderAclData,
} from "../../lib/acl";
import { listReach } from "../../lib/reach";
import { isPlatformRoot } from "../../lib/platform";
import { filedIn, firstPeople, folderAudience } from "../../lib/audience";
import { createFolderRecord, kindOf, kindOfSpace, resolveFolderTarget, SPACE_NAME } from "../../lib/folders";
import { fileDocument } from "../../lib/placements";
import { folderGithub } from "../../lib/github/agents";
import { ROLES } from "../../lib/access";
import { renameDocument, TITLE_LIMIT } from "../../lib/rename";
import { refuseSyncedName, renameFile } from "../../lib/management";
import { markerOf } from "../../lib/github/marker";
import { FILE_NAME_EDITORS, NO_FILE_NAME } from "../../lib/github/names";
import * as admin from "firebase-admin";
import { bucketName } from "../../config";
import { changeAddress, isAddressRefusal, TAKEN, type AddressState, type ClaimBucket } from "../../lib/address";
import { setFolderDesign } from "../../lib/design/apply";
import { safeSegment } from "../../lib/http";
import {
  FOLDER_LIMIT,
  compareFolderKeys,
  encodeFolderCursor,
  folderCursorOf,
  type FolderKey,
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
      `List the folders you can see, each with its full path and how many people can read it, ${FOLDER_LIMIT} at a time, top levels first. ` +
      "`truncated` says there are more: call again with `cursor` set to the `nextCursor` it returned, or pass `parent` to list only what is beneath one folder. " +
      "Before you create a folder, look for one of that name where you would put it, and reuse it. " +
      "Filing a document in a folder shares it with all of them: get_folder says who they are. " +
      "Use an id as the `folder` argument to publish_document or move_document.",
    inputSchema: {
      type: "object",
      properties: {
        parent: {
          type: "string",
          description: "A folder id, from list_folders: list only the folders beneath it, at every depth. Omit for every folder you can see.",
        },
        cursor: { type: "string", description: "The `nextCursor` from the previous call, with the same `parent`." },
      },
    },
    async run(ctx, args) {
      const after = folderCursorOf(args.cursor);
      // Every folder the caller is a member of, as the workspace reads them:
      // a path is only true when every ancestor's name is known, so the whole
      // set is read and only what goes back is paged.
      const snap = await ctx.db
        .collection("folders")
        .where("members", "array-contains", ctx.caller.emailLower)
        .orderBy("createdAt", "desc")
        .get();
      // A trashed folder is listed by list_trash, never as a place to put
      // anything, and takes no place on a page.
      const live = snap.docs.filter((d) => !isTrashed(d.data()));
      const nameOf = new Map(live.map((d) => [d.id, String(d.data().name ?? d.id)]));

      const parent = str(args, "parent");
      if (parent) {
        const found = snap.docs.find((d) => d.id === parent);
        // The same answer as for an id that does not exist, to anyone who is
        // not a member of it; its own members already know it is in the Trash.
        if (!found) throw new Error(`no folder with id "${parent}"`);
        if (isTrashed(found.data())) throw new Error("that folder is in the Trash: list_trash lists it, and restore_from_trash brings it back");
      }

      // A Built in folder, the platform's (§26): filing into it publishes to every account it opens to.
      const platformRoots = new Set(live.filter((d) => isPlatformRoot(d.data())).map((d) => d.id));
      const rows = live
        .filter((d) => !parent || asArray(d.data().ancestors).includes(parent))
        .map((d) => {
          const v = d.data();
          const name = String(v.name ?? d.id);
          const ancestors = asArray(v.ancestors);
          const root = ancestors[0] ?? d.id;
          const row = {
            id: d.id,
            name,
            // Which space it is in: only that space's items may be filed in it (§26).
            space: SPACE_NAME[kindOf(v)],
            parent: typeof v.parentId === "string" ? v.parentId : null,
            path: folderPath(ancestors, name, nameOf),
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
          return { row, key: [ancestors.length, row.path, d.id] as FolderKey };
        })
        .filter((r) => !after || compareFolderKeys(r.key, after) > 0)
        .sort((a, b) => compareFolderKeys(a.key, b.key));

      const page = rows.slice(0, FOLDER_LIMIT);
      const truncated = rows.length > FOLDER_LIMIT;
      const folders = page.map((r) => r.row);
      // Sorted by path so the page reads as a tree, and compared by code
      // unit rather than by locale so two callers get the same order.
      folders.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
      return {
        folders,
        truncated,
        ...(truncated ? { nextCursor: encodeFolderCursor(page[page.length - 1].key) } : {}),
      };
    },
  },

  {
    name: "get_folder",
    description:
      "Who can read one folder, and so who can read anything filed in it: everyone by email (the first 25, then a count), " +
      "who can edit, the teams it is shared with, named only for teams you are in, and `throughFolders` when a link or a public level opens it to people beyond them. " +
      "Nobody is emailed when a document is filed, so tell the person who will be able to read it before you file it here. " +
      "With `k`, a folder shared with you by link instead lists one level of what it holds, to read: its subfolders and documents. " +
      "A folder synced with GitHub says its repository, branch, path and how many items beneath it need attention: documents not on GitHub as they are here, and pages on GitHub that didn't come in (`github`).",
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
      const [paths, { audience, above }] = await Promise.all([
        filedIn(ctx.db, ctx.caller, [id]),
        folderAudience(ctx.db, ctx.caller, snap),
      ]);
      const editors = firstPeople(v.editorMembers);
      // Only inside a synced tree, from records its audience already read (SPEC §27).
      const github = folderGithub(ctx, id, v, above);
      return {
        id,
        name: String(v.name ?? id),
        path: paths.get(id)?.path ?? String(v.name ?? id),
        owner: String(v.ownerEmail ?? ""),
        ...audience,
        editors: editors.people,
        moreEditors: editors.more,
        canWrite: canEditFolder(v as FolderAclData, ctx.caller.uid, ctx.caller.emailLower),
        ...(github ? { github } : {}),
      };
    },
  },

  {
    name: "create_folder",
    description:
      "Create a folder, at your root or inside one you can edit. Look in list_folders first, with `parent` for inside one, and reuse a folder of that name rather than make a second. " +
      "One made inside a shared folder is shared with that folder's people too. Returns its id.",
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
      "Set the design system that documents published into a folder of documents from now on are dressed in, or clear it with design \"none\"; " +
      "its subfolders inherit it, from the nearest folder that sets one. Documents already in it keep their look: offer to restyle them with update_document design. " +
      "For the folder's owners and editors.",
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
      "File a document in a folder. Its owner moves it there (OMIT `folder` for the root), which changes who can read it: that folder's people, link and public level. " +
      "Anyone else it is shared with files it in a folder of their own that they can edit: it stays where its owner keeps it and is listed there too (`placed: true`); OMIT `folder` to take your listing out. " +
      "Its link and public level never reach a listing, and nobody is emailed. `removeFrom` takes it out of a folder you can edit. " +
      AGENTS_RULE_ACCESS + " Run `dryRun` first: it says who would gain and lose access (`gains`, `loses`), and for a folder synced with GitHub whether its repository would take it (`github`), and changes nothing; tell your person before anyone gains it. " +
      "The result says where it is and who can read it (`access`); in a folder synced with GitHub, `access.github` says it goes to the repository, and names it when you can read the folder that syncs.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document id." },
        folder: {
          type: "string",
          description:
            "Destination folder id, from list_folders. OMIT to move it to the workspace root, or, for a document you do not own, to take your listing out.",
        },
        role: { type: "string", enum: [...ROLES, "none"], description: "For a document you do not own: what that folder's people get, up to your own role and only as an editor or approver if you are one; \"none\" lists it only. Default: your own role if you may share it, otherwise none." },
        removeFrom: { type: "string", description: "Take its listing out of this folder instead: yours, or one in a folder you can edit." },
        dryRun: { type: "boolean", description: "Say who would gain and lose access, and change nothing." },
      },
    },
    async run(ctx, args) {
      const { id, ref, data } = await loadDoc(ctx, str(args, "id"));
      const outcome = await fileDocument(ctx, { id, ref, data }, {
        folder: args.folder,
        role: args.role,
        removeFrom: args.removeFrom,
        dryRun: args.dryRun === true,
      });
      // `folder` stays as it was for an owner's move, the home: an installed
      // CLI prints it. For a listing it is the folder it is listed in now.
      const answer = { id, ...outcome, placed: outcome.kind !== "home" };
      if (outcome.dryRun) return answer;
      return withReaderAddress({ ...answer, ...(await whereAndWho(ctx, id)) }, { id, data });
    },
  },

  {
    name: "rename_document",
    description:
      "Change a document's title, its address, or both. The title is the name the workspace lists it under, and whoever may edit may change it. " +
      "The address is the part of its link after /d/: only its owner may change it, to one no other document holds, and a document has up to 10 in its life. " +
      "Its id never changes, and every address it has had still reaches it unless its owner retires that one, so links already sent keep working. " +
      "An HTML document's own <title> is part of its content and stays as written; link previews still show that one. " +
      "In a folder synced with GitHub, its editors may also rename its file, `fileName`, its name in its folder here and on GitHub, on its own: a title or an address never renames it.",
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
        fileName: {
          type: "string",
          description:
            "The new file name of a document in a folder synced with GitHub, its editors' alone: one name that works on every computer; a Markdown document's ends in .md or .markdown, an HTML document's in .html or .htm. Sent on its own, without title or address. Optional.",
        },
      },
    },
    async run(ctx, args) {
      const asksTitle = args.title !== undefined;
      const asksAddress = args.address !== undefined;
      const asksFile = args.fileName !== undefined;
      // A file name is renamed by renameFile, which checks inside itself, so it can't join "both are checked before either
      // changes" below: it goes on its own, refused with anything else before anything is read.
      if (asksFile && (asksTitle || asksAddress)) throw new Error("rename the file on its own, without a title or an address");
      if (!asksTitle && !asksAddress && !asksFile) throw new Error("send title, address or both, or fileName on its own");
      // Whoever may edit may retitle, as in the workspace list, which takes no
      // link key either (POST /organize); the address is the owner's alone.
      const { id, ref, snap, data, proof } = await loadDoc(ctx, str(args, "id"));
      if (asksFile) {
        // As POST /organize's fileName op: anybody but its editors, by renameFile's own test, is told whose it is, so somebody
        // open editing lets in never learns from the words whether it is synced. Then a frozen document is refused as every
        // write is, then the marker on the record just read, so outside every tree it reads nothing more (SPEC §2, §27).
        if (!isDocEditor(data, ctx.caller.uid, ctx.caller.emailLower)) throw new Error(FILE_NAME_EDITORS);
        refuseIfFrozen(data);
        if (!markerOf(data)) throw new Error(NO_FILE_NAME);
        const fileName = await renameFile(ctx, id, typeof args.fileName === "string" ? args.fileName : "", { typed: true });
        return withReaderAddress({ id, fileName }, { id, data });
      }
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
