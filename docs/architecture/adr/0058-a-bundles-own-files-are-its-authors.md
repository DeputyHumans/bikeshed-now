# 0058 — A bundle's own files are its author's; a picture read by path comes back as one

**Status** Accepted · **Spec** §19, §24, §25, §26

## Context

An agent making a design system asked whether it could put reference pictures in it, and other assets. Nothing it read said so either way.

The server already took them. A folder or a zip holds files of any type, in any folders. A design system keeps every file it is sent, though only its `DESIGN.md`, `VOICE.md`, `AGENTS.md`, `effects.css`, `specimen.json`, fonts, logo and the graphics `effects.css` names are read or reach a document. A template's files, except its page, `AGENTS.md`, `METHOD.md` and `_design/`, are copied into every document made from it.

What agents were told was partial and in places wrong. `publish_document`'s `format: design` named only `VOICE.md`, `AGENTS.md`, `fonts/` and `logo/`. The publishing skill said "Anything else is refused" after a table of what a page may be, which reads as though a bundle could hold nothing else. Nothing said what a template's files become, or what a file in a design that Bikeshed does not read is for.

And a picture was invisible to the agent that had to use it. `get_document` with a `path` answered any file that is not text by its size and hash, and so did `bikeshed get --file`. A reference picture in a design could be stored but never looked at by whoever applied the design.

## Decision

1. **A design system or template has whatever structure its author gives it.** Bikeshed names no folder for references, samples or anything else of the author's own. Its `AGENTS.md` says what each file Bikeshed does not read itself is for and how an agent uses it, one line for a file or a folder of like files (`ASSETS_CONVENTION`, `lib/conventions.ts`). A design system's go under "What this is". A template's go in its making part, which stays with the template. A plain document is not asked to: its `AGENTS.md` stays as lean as it was.
2. **One home says what each kind of item holds and how its files travel**: `bs-publish/references/files.md`, served at `/skills/bs-publish/references/files.md`. The agent guide, the skills, the tools and the CLI's help say it in short and give that address (ADR 0056).
3. **A picture read by path comes back as an image.** For a PNG, JPEG, GIF or WebP of at most 3.75 MB, `get_document` answers its JSON and, after it, an MCP `image` block. Its type is read from its bytes, never its name, because bytes sent as an image that are not one fail the model's whole turn. The base64 rides on the output under a symbol, so neither the JSON text nor `structuredContent` carries it. Anything larger, or of another type, is still answered by its size and hash, with a `note` saying why.
4. **The CLI saves what it reads.** `bikeshed get … --out <file|dir>` saves the file as stored, a picture, a font or a page alike, from its `/content` address with the token. A folder keeps the file's own name, as `cp` does. It never replaces a file without `--force`. `--out -` writes the bytes to stdout, and never a binary onto a terminal. It is the preferred way, rather than redirecting stdout.

## Consequences

- An agent applying a design or a template can look at the pictures it was given, and reads what each is for before it acts.
- A result carrying a picture costs up to 5 MB of an agent's context. An agent pays it only by naming the file.
- A client that shows only `structuredContent` never sees the picture. Its JSON still says `image` and the type, so it knows one was sent.
- Nothing checks that an `AGENTS.md` names every file. It is a rule for agents, not a refusal, because whether a file needs a line is a judgement only its author can make.
- The CLI writes files on the caller's disk. `--force` is the only way it replaces one.

## What would change this

- Hosts dropping or refusing MCP image blocks in tool results. Then a picture goes back to being named by its size, and an agent fetches it another way.
- Models taking larger images, or agents needing pictures over 3.75 MB. Then the cap moves with what a model's API takes.
- Authors leaving files undescribed often enough that agents misuse them. Then a publish warns, as a template's untagged `AGENTS.md` does, naming the files nothing describes.
