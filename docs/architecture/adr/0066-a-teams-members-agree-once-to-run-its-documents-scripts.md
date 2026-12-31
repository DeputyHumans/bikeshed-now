# 0066 — A team's members agree once to run its documents' scripts

**Status** Accepted · **Spec** §2, §4, §6c, §18 · **Amends** [0002](0002-two-scope-trust.md) (a third scope), [0021](0021-a-documents-script-runs-only-with-consent.md) (a third answer to who may run a document's script)

## Context

[0021](0021-a-documents-script-runs-only-with-consent.md) left two ways to run a document's scripts: a superadmin turns them on for every reader, or each reader does for themselves, on each document, again after every version. A team that works in interactive documents every day presses the same button on each of them, and after each revision.

The obvious fix is a switch: the owner of a document turns its scripts on for a team they run. On its own that reopens what 0021 closed. Anybody can make a team and put any address in it, and the person put there never agreed. Make a team, add a stranger, share a page with it and send the link, and the page's script acts as them.

## Decision

**It takes two people.** The document's owner turns its scripts on for a team they own or administer, and each member agrees, once for the team, to run what its owner and admins turn on. Neither half does anything alone.

- **The agreement is the member's own.** It is `teams/{teamId}.scripts`, written by `POST /team` op `scripts` for the caller's own address and nobody else's. Agreeing takes a browser session; taking it back takes any credential. Leaving the team, or being removed from it, ends it in the same transaction, so being added again asks again.
- **The switch is on the document.** It is `docs/{docId}.trustedTeams`, at most ten, written by `POST /trust` with a `team` and the `versionId` its owner is looking at. A head that has moved is refused, because its scripts are ones they have not seen. The document has to be shared with that team, directly or through a folder. A token can turn it off, never on.
- **One rule decides, in both runtimes:** the document is on for the team, its owner still owns or administers the team, and the reader is that owner or a member who agreed. `runsForTeams` in `functions/src/lib/scriptlock.ts` answers it for the run address, and its twin in `app/src/viewer/frameMode.ts` for the frame. `functions/test/fixtures/team-trust-vectors.json` holds them together.
- **Nothing carries to a new version.** It is withdrawn with the other two scopes, whoever publishes. The teams it was on for are remembered in `trustedTeamsBefore`, which decides nothing: it is only how the owner is offered to run the new version for the same teams in one press.
- **Everyone stays a superadmin's.** Nothing here changes 0021's global scope.

## Consequences

- A member is asked once for a team, not once for each document and version.
- An owner presses once after each new version, their own and an agent's alike.
- Agreeing is broad. It covers documents that do not exist yet, and admins appointed later. The dialog says so before the button, and the team's page takes it back. A superadmin's account should not agree for a team somebody else runs: a script running as a superadmin can turn scripts on for everyone, on the documents that superadmin owns.
- Someone who can edit a document can put a script in it, and publishing withdraws the team's switch, so it runs only once the owner has turned the new version on. The dialog tells an owner whose document other people can edit to check it first.
- A reader's request for the run address reads up to ten team records, and only on a document that is on for a team.
- Stopping sharing a document with a team does not turn its scripts off for members who can still read it another way. They agreed to the people, and the people have not changed.
- `scripts/delete-version.mjs` moves the head back without a publish, so it withdraws the team's switch itself.

## What would change this

- A way to join a team that the person has to accept. Accepting could carry this question, and the document would never have to ask it.
- Documents served from an origin of their own, which would make the consent unnecessary ([0021](0021-a-documents-script-runs-only-with-consent.md)).
- Members agreeing without reading. Then an agreement should end after a while, or cover the documents that exist when it is given.
