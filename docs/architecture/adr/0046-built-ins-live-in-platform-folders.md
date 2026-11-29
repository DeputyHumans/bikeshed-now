# 0046 — Built-ins live in platform folders that superadmins keep

**Status** Accepted · **Spec** §2, §5, §13, §26

## Context

The first catalogue marked each built-in template and design system with a field, `builtin: true`, and a `category`, both written only by the operator's publish script. The app drew "Built in" as a gallery above a person's own templates, grouped by category. Reviewing it, the owner asked for the categories to be folders like any other: kept by the deployment's superadmins, with their sharing managed as any folder's is, and shown to every signed-in person by default under Templates and Design systems.

Three existing rules shaped the answer. Membership is denormalised and rules are not filters (ADR 0006): adding every account to a folder's members would put every address on every built-in, refan a write per account per sign-up, email everyone and flood everybody's Shared with me. A public folder's reach opens what is beneath it to read and nothing else (ADR 0019), and nothing lists a folder to someone who is not its member: a stranger's public folder must never appear in anybody's workspace by itself. And the superadmins are deployment configuration, `BIKESHED_SUPERADMINS`, never committed, with exactly one power until now: trusting a page's scripts for everyone (ADR 0021).

## Decision

1. **A built-in is an item filed in a platform folder.** A platform root is a folder at the root of the Templates or Design systems space whose record says `platform: true`. Only the operator script writes the field, and only on a root. Everything beneath a root is in its tree, found through the folder's stored `ancestors`, so moving a folder or an item in or out needs no cascade. The `builtin` and `category` fields are gone; a category is a folder.
2. **It is listed to whoever it opens to, and to nobody else.** The server lists the platform trees, projected to names, parents and kinds, never members, grants or keys: to their members, and to everyone, signed in or not, for a folder public by its own level or an ancestor's. An unlisted one is listed to its members alone, as anywhere. A person sees the items in it they may read. Signed out the answer holds only what anyone may read, and is cached for everybody.
3. **Superadmins keep them.** They are made approvers of each root when it is made, so they edit, file and capture covers as editors do. Beyond their grants, any superadmin manages what is in a platform tree as its owner does: sharing, visibility and expiry, moves, the Trash. Through a browser or a token alike: the owner chose that an agent of a superadmin may do what the superadmin may.
4. **Access is a folder's.** Visibility, expiry, people and teams are set as on any folder, by the same tools. Each built-in item is also public on its own, so anyone signed in may comment on it.

## Consequences

- A built-in is a template or a design system like any other, so nothing about using, reading, forking or restyling one is special. Removing one from the catalogue is moving it out of the tree, or the Trash.
- The listing reads every platform folder and what is filed in them on each signed-in request, a few queries; a deployment with thousands of built-ins would want a stored projection.
- A superadmin's power now reaches every account through what it files under Built in. A team granted on a platform folder hands that power to whoever its admins add, and a superadmin's token can use it unattended. Both were accepted as the price of keeping the catalogue like any folder.
- Changing the superadmins does not change grants already made: the next ones are made approvers in the Share dialog, and a departing one is removed there.

## What would change this

- A catalogue large enough that listing it per request costs more than it should: then a projection written by the cascade, as `public/{docId}` is.
- Built-ins that must not be commented on, or must differ by organisation: then the platform folders' own sharing, per team, is the place, and this decision holds.
