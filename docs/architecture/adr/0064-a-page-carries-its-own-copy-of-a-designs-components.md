# 0064 — A page carries its own copy of a design's components

**Status** Accepted · **Spec** §19, §25, §26

## Context

A design can bring components with markup, styles, scripts and pictures in files of their own ([ADR 0060](0060-a-design-may-bring-its-own-poster.md)). A document that wears the design gets only `_design/`: its stylesheet, fonts and named graphics. The rest reached a page when an agent copied it, and all the agent was told was to copy it beside the page. It was not told where, which files belong together, or what happens at the next restyle. The one command said to fetch a whole design saved its `DESIGN.md` alone. Nine of the ten built-in designs with components also used colours of their own with no fallback, so a page restyled to another design lost its menu's ground and words.

The DESIGN.md format already points at companion files, with `@` before a path, and says nothing of scripts or of how a component reaches a page. Nothing here adds to the format.

## Decision

1. **A page carries its own copy.** An agent copies the component's files into one folder named for the design, their paths kept, and links them. The server lays no component into a document. The procedure is one reference of the `bs-design` skill, `components.md`, and other texts link to it.
2. **A restyle keeps them.** The folder is outside `_design/`, so a restyle to another design leaves it, and the components take the new design's values through the vocabulary. For that, a component gives every colour of its design's own a fallback, ground and words as a pair (D-97), and the built-ins are checked for it.
3. **A template may link a component's script**, a built-in included, if it is whole without it. Still no script written into the page, no inline handler, no library and nothing from another site. A document made from it runs the script only under its own trust (§6c): a trusted design or template vouches for nothing made from it.
4. **A whole design can be fetched in one step.** `bikeshed get --all --out` saves every file of a version, and `get_document` lists a design's or template's files.

The server laying the components in, as it does the stylesheet, was the alternative. It would carry a design's fix to every document at its next restyle. It would also replace scripts in documents whose readers had trusted what they had read, change markup's meaning under pages it never looked at, and at a restyle to another design leave the page linking files that are gone.

## Consequences

- A page keeps working when its design changes, moves to the Trash or is restyled off it, and a download of it is whole.
- A fix to a component does not reach the pages that copied it. An agent copies it again, when asked.
- Each document stores its own copy. The files are small, and each is stored once per document.
- An agent with no shell cannot copy a binary picture. It says which are missing.
- A document made from a template with a script asks its readers for trust, which one made from a template without does not. No built-in template carries one yet.
- A person's own design may lack the fallbacks. Its author is told to give them; only the built-ins are checked.

## What would change this

Agents still leaving a component's files behind, or people wanting a design's fixes to reach documents they have already made. Then the server lays the files a page links into `_design/parts/`, and has to answer what a restyle to another design does with them.
