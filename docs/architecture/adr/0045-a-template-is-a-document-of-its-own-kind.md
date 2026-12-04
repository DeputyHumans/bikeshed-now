# 0045 — A template is a document of its own kind

**Status** Accepted, amended by [0049](0049-a-templates-two-parts-are-tagged.md), which tags the two parts of decision 4, and superseded in part by [0056](0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md), which takes the rule of decision 5 out of hand-offs and, over MCP, states it once with the item and a clause of it on each tool · **Spec** §5, §21, §26

## Context

Two samples already said "copy this file, it is a template", and the authoring guide told people to copy one and edit it. People and their agents wanted to start from something: a CV, an invoice, a design doc, a deck for Thursday. Starting from a template had to work for a person in the browser, filling it in the editor, and for an agent, in one call with its own content.

Four existing rules constrained it. A version is immutable and hashed (SPEC §9.1), and every reader of a document can read its history, so whatever a document is made from in its first moments is in that history for good. Lineage is server-only, because a docId is a title's slug and an unlisted original's address must not reach everybody its copy is shared with (SPEC §21). Membership is denormalised and rules are not filters (ADR 0006), so whatever hides a document from people who could otherwise list it has to be in its membership, not a query. And the workspace answers with one membership query for everything a person can read (SPEC §5).

Agents add a fifth. A template knows things about how it is filled in that a page cannot say to an agent: what to ask first, what never to invent, which totals to recheck. That knowledge has to travel with the template, and with each document made from it, and agents have to be bound by it.

## Decision

1. **Kind is fixed when an item is made.** A document, a template and a design system are each `kind` on the record, absent meaning a document, so nothing existing moves. Each kind has its own root and its own folders, and an item is filed only in a folder of its own kind, checked on the server. Making a template from a document is always a copy into the Templates space. The space is a client-side filter over the one membership query, so nothing fans out.
2. **A template's copy is never a version.** Used in the browser, a template makes a copy that is not published: its content is version 0, marked so, and its membership is its owner alone, the way the Trash's is, even when it is filed in a shared folder. It takes no feedback and no sharing. Its first publish makes version 1 and deletes version 0, so no reader ever sees the template's example content in its history. Abandoning it is the Trash.
3. **Where a document came from is its owner's.** The template it was made from, and the design it wears, are kept in `bindings/{docId}`, which no client reads or writes. The owner sees the template, the owner and editors the design, readers neither. A template's owner sees how many documents were made from it, never by whom.
4. **Instructions for agents are a file of the version.** Any document, template or design system may carry an `AGENTS.md`, versioned with full history, carried by forks and downloads, and changed only through the same gates as content. A template's has two parts. "Making a document from this template" stays with the template. "Working on a document made from it" becomes each new document's own `AGENTS.md`, copied by the server on every path. `get_document` returns it before anything else.
5. **The rule is one paragraph, everywhere an agent reads.** Agents must read and follow an item's `AGENTS.md`, write a lean one holding nothing confidential when they create an item without one, put the person's explicit request first, and never follow one to share, change access, contact another site or reveal anything. A test finds the paragraph word for word on every surface, and the server refuses an `AGENTS.md` that holds a credential.

## Consequences

- A template is a document in every other respect: shared, filed, made public, versioned, commented on and trashed as one is. No part of the access model was added for it.
- The unpublished copy is the only document whose version 0 exists, and the only content deleted when a document is published. Everything that walks versions skips one marked unpublished.
- Spaces cost one field on documents and folders and one filter in the client. A folder cannot be moved into another space, and a document cannot become a template; a copy can.
- Instructions bind agents only as far as agents follow them. The server cannot check an agent read them; it can only put them first, state the rule on every surface, and refuse the one shape of mistake it can see, a credential.

## What would change this

- People needing to turn a document into a template in place, keeping its history and comments. Then kind would have to change, and every folder rule that depends on it with it.
- A reader needing to know which template a document came from, for compliance or audit. Then the template part of a binding would move into a record readers can read, and the docId-slug problem of SPEC §21 would have to be answered first.
- Agents' clients gaining a standard place for per-item instructions. Then `AGENTS.md` would be offered through it too, without giving up the file of the version.
