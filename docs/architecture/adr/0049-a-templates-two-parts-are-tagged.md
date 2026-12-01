# 0049 — A template's two parts are tagged

**Status** Accepted · **Spec** §2, §26 · **Amends** [0045](0045-a-template-is-a-document-of-its-own-kind.md), decision 4

## Context

A template's `AGENTS.md` has two parts (ADR 0045). The making part stays with the template and tells an agent how to make a document from it. The working part becomes the `AGENTS.md` of every document made from it. The server found each one by an exact heading, "## Making a document from this template" and "## Working on a document made from it", and took everything up to the next heading of the same level.

A heading spelled any other way found nothing, and nothing said so. A template whose author wrote "Working on documents made from it" made documents with no instructions for agents at all, which is the one thing the two parts exist to prevent. The browser made it likelier: a template's new `AGENTS.md` started as the four-heading lean shape every document's does, which has neither heading. And a part ended at the next `##`, so its own subheadings had to be written a level lower than the document would show them.

## Decision

Each part sits between its tags, each tag on a line of its own: `<making-a-document>` and `<working-on-the-document>`. What the working tag holds is copied as written, under "# Instructions for agents" unless it opens with a title of its own, so its headings are the document's. Nothing outside the two tags is copied anywhere. Tags are matched only as whole lines, so a sentence that names one is not one.

The headings are still read, for now, wherever a tag is not there: every template made before this keeps working without a new version.

A template made from now on carries `agentsTagged: true` on its record. When a version of one brings an `AGENTS.md` that lacks either tag, the version is made all the same, and its result carries `warnings` that say which part is missing, what follows from that, and whether its heading was found instead. Nothing is refused: a template is still worth having without its instructions, and the person who made it can be told rather than stopped. A template made before is never told, so an owner who never touches it again is not nagged about a form they could not have known.

In the browser, a template's `AGENTS.md` starts in its two tags. The editor carries each tag as a comment, because the page it edits wraps each heading in a section, and the browser closes a tag left open at the end of its section: the next save would have left the working part outside its tag.

Every built-in is written in the tags, and `scripts/check-content.mjs` holds it to them.

## Consequences

- A misspelled heading inside a tag is the part's own business: the part is found by its tag, so the document gets it, misspelling and all.
- A template's raw `AGENTS.md`, as `get_document` and the `.md` brief show it, now contains two tags that are not Markdown. An agent reads them as the boundaries they are; the browser shows the file without them.
- An owner of an older template who wants the warning-free form adds the tags themselves. Nothing rewrites a file someone else wrote.
- `agentsTagged` is one more field on a template's record, written only by the server.

## What would change this

Remove the heading fallback once no template made before 0.45.0 is still used: then a template without the tags has no parts, and the warning says so. Reverse the tags themselves only if agents' clients settle on a standard way of marking per-item instructions for agents, which the two parts would then follow.
