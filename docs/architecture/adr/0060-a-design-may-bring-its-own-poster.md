# 0060 — A design may bring its own poster

**Status** Accepted · **Spec** §6c, §6d, §25

## Context

Bikeshed wrote all of a design's page. It opens on a poster drawn from the design's tokens, and that first screen is also the design's cover on every card. The poster says what the colours, the type and the logo are. It cannot say what the design is for beyond its tokens: how its author means a menu to open, how a page is laid out in it, what a component looks like in use. An author had nowhere to show that, and an agent dressing a document in the design had only the tokens and the prose to go by.

A page written by the author is a page that can hold a script, which the design's own page never did.

## Decision

1. **A `poster.html` at a design's root is its author's page, and the design's page opens on it.** It is a tab of its own, Poster, first and chosen. Overview and the rest follow as they were. Without the file the page is, byte for byte, the one Bikeshed always wrote.
2. **It is shown in a frame, as its own page.** A design-aware page has a stylesheet, ids and a layout of its own. Copied into the design's page it would fight with that page's, and the page Bikeshed writes would stop being one that runs nothing.
3. **Its scripts run under the design document's trust, and there is no second trust.** The frame has no `sandbox` attribute. It inherits the reading frame's, its response carries the script lock, and its relative address inherits `!run`, so it runs a script exactly where the design document would: for a reader who trusted it, and for everyone once a superadmin did. The offer to trust looks inside the frame, because the design's page itself never holds a script.
4. **It is the cover.** Nothing about covers changes but that a frame in a page's first screen is now drawn as the page draws it: light, still, and with no script. An author is told what that screen must hold (D-96).
5. **It never blocks and never travels.** A poster that does not link the design's stylesheet, loads a file the design does not have, is over 256 KB or is not UTF-8 is a warning, `bikeshed/poster`, and the last two leave it out of the page. A load from another site is the error it is in any text of a design. Applying a design copies only `_design/`, so no document receives a poster or anything it uses.
6. **It is the reference an agent builds from.** The convention on a bundle's own files ([ADR 0058](0058-a-bundles-own-files-are-its-authors.md)) now names it: before making anything in a design, read its `poster.html` and the files it uses, and build with its components instead of inventing them. A built-in's poster has to be fit for that (D-97): each component's markup, styles and script in files of their own, each named in AGENTS.md, and no script written into the page.

A spike in Chromium, WebKit and Firefox came first, because a poster has to be whole with no script. In a frame that runs none, inside the sandboxed reading frame, a declarative `popover` opens by pointer and by keyboard, closes with Escape and on a click outside, and moves the page through `:has(:popover-open)`, with its `@starting-style` transitions. The poster's script did not run there, nor at its own address, and did run under `!run`.

## Consequences

- A design can show an interaction, such as a menu, that no token describes, and an agent can copy it from files rather than from a description.
- The first thing a reader sees in a design is no longer always Bikeshed's. A poor poster makes a poor cover, and only the built-ins are checked.
- The page's Light and Dark switch does not reach inside the frame. The poster follows the reader's system, as any document does.
- A comment cannot be anchored inside the poster. It can on every other tab.
- On paper the poster prints as much as its frame shows.
- A new version of a design withdraws its trust, as of any document, so a poster's script stops running for everyone until somebody vouches for it again.

## What would change this

- Readers wanting to comment on a poster's passages. Then the poster becomes a document of its own that the design points to, with its own threads.
- Authors needing more than one such page. Then the design's page lists them, rather than one page growing into a site.
- A browser that stops inheriting a sandbox into a nested frame, or the content address losing `!run`. Then the frame needs the lock said on it, and trust a way through.
