# 0048 — A document's address can change; its id cannot

**Status** Accepted · Amended by [0053](0053-a-synced-document-has-a-file-name.md): an address change never renames a synced file · **Spec** §2, §4, §13, §17, §19, §21 · **Amends** the "never changes" of SPEC §4

## Context

A document's address, `/d/{docId}`, was its id: `slugify` of the title it was first published under, or an id its publisher asked for, with six random characters added when that was taken. It never changed. That kept every link ever sent working and made a docId safe to use as the key of everything: Firestore paths and their subcollections, the public mirror, forks and bindings, Storage prefixes, presence, change cursors, staging and the `/content` URLs a page's frame loads.

It also meant a fork lived at `…-invoice-k3x9qa` for good, a document kept an address made from a title it no longer had, and an owner could not give a document an address that says what it is, or one that says nothing at all. Renaming changed only the title. People asked to change the address to any one free on the platform.

Three rules stood in the way of doing that naively. `GET /d/**`, `/embed/**` and `.md` never authenticate, and answer a private document and an absent one byte for byte alike, at a public cache (ADR 0011, ADR 0028). An unlisted document without its key is indistinguishable from an absent one. And an id is never handed out again, because a stale link, a lineage or a saved cursor would then open a stranger's document (ADR 0025).

## Decision

The docId stays the document's permanent key, everywhere it is one. A document gains an `address`, absent until it is first changed, and every address it has had besides its id, the current one included, is recorded for good in a server-only registry, `addresses/{address}` (`docId`, `at`, `by`, and `retired` once retired), from the moment it takes it: a stranger, a crawler or `/unlock` can only reach a document by an address the registry holds. `docs/{docId}.address` alone says which is current; moving back to the docId removes it.

Addresses and docIds are one namespace, and the Storage claim a new document already writes, `docs/{name}/claim`, created only if absent, is its single arbiter: an address change writes that claim for its new address before its transaction, naming its document in the claim's metadata, so a create and an address change racing for one name cannot both win. The transaction then checks that no record, tombstone or other document's registry entry holds the name. `docs`, `docs-developers` and the catalogue's ids are reserved.

Only a document's owner changes its address, never for a built-in and never while it is frozen. A document holds at most ten addresses in its life. An owner may retire an old address: it stays reserved to the document but no longer reaches it.

Every request that names a document is canonicalized once, at its boundary, into a branded `DocId` (`lib/address.ts`), by its docId first and then by the registry, in one read; nothing after the boundary uses the string the request carried. `/content`, `/thumb` and `/download` are not resolved: nothing links to them by address. The viewer resolves before it mounts: a docId reads its record directly, a member's address is a query of their own documents, and anyone else, or any old address, asks `POST /unlock`, which answers only someone who may read the document now and otherwise gives the same 404 as an absent id. Then the bar is replaced with the current address.

Nothing redirects. `/d/**`, `/embed/**` and `.md` answer a private or absent address as they always have; where a document is readable without an account or a key, they name its current address as canonical, and the sitemap lists only current addresses. What is copied or sent out names the current address: Share, a copied link to a passage, a slide or a thread, agent handoffs, emails, the `url` an agent or the command line is given. Links inside the app keep the docId, which always resolves first.

An owner checks an address while typing (`POST /address`), within a daily budget per account; a taken address is refused with nothing changed.

## Consequences

- An old link of any kind keeps reaching its document, unless its owner retired it: a sent email, an agent's saved `url`, an embed on another site, a search engine's index, a bookmark.
- Whether an address is taken can be learned without creating a document, within the daily budget. Until now each such check cost a document in the asker's own name that could not be taken back (threat model, "What still leaks"). Accepted by the owner of the product: owners can choose addresses that give nothing away, and a fork no longer has to carry its original's title in its address.
- The docId still shows in `/content/<docId>/…`, a frame's source, an `og:image` and a Markdown reading's `original`, so the title a document was first published under stays visible to whoever inspects its page. An address change hides it from the address bar, not from the page.
- An old address names the document to anyone who holds it until it is retired, and the owner and the people who see sharing changes see each move (`doc.addressed`).
- A member who opens a moved document by its current address costs one indexed query; anyone else costs one call to `/unlock`. Documents that never move cost nothing more.
- Agents keep the `id` they were given, which never changes, and are given the `address` beside it.

## What would change this

Reverse the changing, not the resolving: if addresses are abused at scale to squat names or probe for documents despite the budget and the cap, stop offering address changes (the `op` is refused and the field goes). Resolution can never be removed once an address exists, because links to it are out in the world; the registry and the boundary resolver stay for as long as any document holds an address other than its id.
