// SPDX-License-Identifier: Apache-2.0
// What the viewer's ⋮ menu holds and in what order: five groups, and the two submenus it drills into (SPEC §7, ADR 0057).

import type { MenuEntry, SubItem } from "../components/Menu";
import type { Kind } from "../workspace/spaces";
import { notesMenuEntry } from "./notesShown";
import { othersMenuEntry } from "./othersShown";

/** A switch the menu shows, and the way to flip it. */
interface Switch {
  shown: boolean;
  set: (next: boolean) => void;
}

/** What decides each row, and what each row does. A row is listed under exactly the conditions it always was. */
export interface ViewerMenuInput {
  /** Its format: a Markdown page downloads its rendered HTML and, with `source`, the Markdown it was rendered from. */
  markdown: boolean;
  source: boolean;
  /** How many files the version holds: more than one downloads as a .zip. */
  files: number;
  /** Its artboards, each downloaded as an image of its own (ADR 0047); 0 for one image of the page. */
  artboards: number;
  /** A phone's bar, which has no room for Print: it waits under Download. */
  condensed: boolean;
  deck: boolean;
  others: Switch;
  /** Its speaker notes; null for a document with none, or while they are edited. */
  notes: Switch | null;
  signedIn: boolean;
  /** The member record is read: the reader is one of its members, owner included. */
  member: boolean;
  owner: boolean;
  /** Shared with this reader by name, through a team or a folder; the toolbar's Share is theirs. */
  sharer: boolean;
  kind: Kind;
  template: boolean;
  trashed: boolean;
  unpublished: boolean;
  /** Reading an older version, which a fork copies. */
  forkVersion: boolean;
  forking: boolean;
  rename: boolean;
  upload: boolean;
  design: boolean;
  instructions: boolean;
  /** Its page has scripts this reader may start or stop: nobody but them, a team, or everyone, as the dialog says (SPEC §6c). */
  scripts: boolean;
  /** Its synced pages on GitHub, from `useDocGitHubEntries`; none for a document GitHub has none of. */
  github: MenuEntry[];
  on: {
    html: () => void;
    source: () => void;
    zip: () => void;
    print: () => void;
    image: () => void;
    slideLink: () => void;
    rename: () => void;
    upload: () => void;
    design: () => void;
    instructions: () => void;
    scripts: () => void;
    marking: () => void;
    share: () => void;
    fork: () => void;
    makeTemplate: () => void;
    tryDesign: () => void;
    details: () => void;
    stats: () => void;
    trash: () => void;
    restore: () => void;
  };
}

/**
 * A group's rows behind one row that drills into them, drawn flat when there is only one and left out when
 * there is none: a submenu of one is a step that hides its only choice (ADR 0057).
 */
export function submenu(id: string, label: string, items: SubItem[]): MenuEntry[] {
  if (items.length === 0) return [];
  if (items.length === 1) return [items[0]];
  return [{ id, label, items }];
}

const NOT_YET = "Publish it first: until then it can't be copied.";

/**
 * The viewer's ⋮, for one reader of one document. Five groups, each closed by a separator, which the menu
 * leaves out wherever a group comes out empty:
 *
 * 1. Reading, for every reader: Download ›, then the switches for what is drawn over the page.
 * 2. Changing it: Rename…, Upload a new version…, Settings ›.
 * 3. Sharing and copies: Share…, Fork…, Make a template from this…, Try it on a document….
 * 4. About it: Details…, Activity…, Open on GitHub ↗.
 * 5. Move to Trash, or Restore from Trash.
 *
 * No headings: the separators group the rows, and a heading per group would make the menu taller by as many rows.
 * The versions are not listed here: Details lists every one, and the version chip opens it. Share… and Fork… are
 * listed for everyone they apply to, and the toolbar leaves out whichever of them it shows as a button (`withoutShown`).
 */
export function viewerMenu(m: ViewerMenuInput): MenuEntry[] {
  const download: SubItem[] = [
    { id: "html", label: m.markdown ? "Rendered HTML" : "HTML", onSelect: m.on.html },
    ...(m.source ? [{ id: "source", label: "Markdown source", onSelect: m.on.source }] : []),
    ...(m.files > 1 ? [{ id: "zip", label: "All files (.zip)", onSelect: m.on.zip }] : []),
    // On a phone Print is listed here instead of on the toolbar: the bar already fills 400px, and printing
    // from a phone is rare enough to sit a step further away. Anywhere wider it is a button and is not listed twice.
    ...(m.condensed ? [{ id: "pdf", label: "Print or save as PDF", onSelect: m.on.print }] : []),
    { id: "image", label: m.artboards ? "Images…" : "Image…", onSelect: m.on.image },
  ];

  const settings: SubItem[] = [
    // Its owner's and editors', on a document or a template, on the version a restyle is made from (SPEC §25).
    ...(m.member && m.design ? [{ id: "design", label: "Design…", onSelect: m.on.design }] : []),
    // What its readers' agents are told (SPEC §26).
    ...(m.instructions ? [{ id: "agents", label: "Instructions for agents…", onSelect: m.on.instructions }] : []),
    // The one way back once they run: the banner that offers them is gone by then (SPEC §6c).
    ...(m.scripts ? [{ id: "scripts", label: "Scripts…", onSelect: m.on.scripts }] : []),
    // What its exports are stamped with, its owner's to say (SPEC §20).
    ...(m.member && m.owner && !m.trashed ? [{ id: "marking", label: "Marking on exports…", onSelect: m.on.marking }] : []),
  ];

  // A template's fork is a copy of the template itself, for making your own version of it (SPEC §21, §26).
  const fork = m.template
    ? m.forkVersion ? "Copy this version of the template…" : "Copy the template…"
    : m.forkVersion ? "Fork this version…" : "Fork…";

  return [
    ...submenu("download", "Download", download),
    // The address follows the slide too; this is the same link, in one step (SPEC §6e).
    ...(m.deck ? [{ id: "copy-slide-link", label: "Copy link to this slide", onSelect: m.on.slideLink }] : []),
    // For every reader, alone or not: the eye beside the people is there only while somebody else is (SPEC §6, §16).
    othersMenuEntry(m.others.shown, m.others.set),
    // Only for a document that has notes, and not while editing them (SPEC §6d).
    ...(m.notes ? [notesMenuEntry(m.notes.shown, m.notes.set)] : []),
    { id: "sep-read", separator: true },

    ...(m.rename ? [{ id: "rename", label: "Rename…", onSelect: m.on.rename }] : []),
    // Not reachable while editing: the editor's toolbar replaces this menu.
    ...(m.member && m.upload ? [{ id: "upload-version", label: "Upload a new version…", onSelect: m.on.upload }] : []),
    ...submenu("settings", "Settings", settings),
    { id: "sep-change", separator: true },

    // Everyone it is shared with opens Share; what they may change there is the dialog's to say (SPEC §2).
    ...(m.member && m.sharer && !m.trashed
      ? [{ id: "share", label: "Share…", disabled: m.unpublished, reason: "Publish it first: until then only you can see it.", onSelect: m.on.share }]
      : []),
    // For every reader, owner and anonymous alike: a reader who is not signed in is sent to sign in and
    // comes back to the fork (SPEC §21).
    { id: "fork", label: fork, disabled: m.forking || m.unpublished, reason: m.unpublished ? NOT_YET : undefined, onSelect: m.on.fork },
    // Any document you can read can start a template: an as-is copy, or a general one your agent makes (SPEC §26).
    ...(m.kind === "document" && m.signedIn
      ? [{ id: "make-template", label: "Make a template from this…", disabled: m.unpublished, reason: NOT_YET, onSelect: m.on.makeTemplate }]
      : []),
    // A design system's page: try it on one of your own documents (SPEC §25).
    ...(m.kind === "design" && m.signedIn && m.member && !m.unpublished
      ? [{ id: "try-design", label: "Try it on a document…", onSelect: m.on.tryDesign }]
      : []),
    { id: "sep-copy", separator: true },

    // For every reader: how long it is and when it was updated is anyone's to know; who did it and every
    // version is a member's, so only they are told the versions are there (DetailsPanel).
    { id: "details", label: m.member ? "Details and versions…" : "Details…", onSelect: m.on.details },
    ...(m.member ? [{ id: "stats", label: "Activity…", onSelect: m.on.stats }] : []),
    // Where GitHub holds it, once it has reached there (SPEC §27).
    ...m.github,
    { id: "sep-about", separator: true },

    ...(m.member && m.owner
      ? [m.trashed
          ? { id: "restore", label: "Restore from Trash", onSelect: m.on.restore }
          : { id: "trash", label: "Move to Trash", danger: true, onSelect: m.on.trash }]
      : []),
  ];
}
