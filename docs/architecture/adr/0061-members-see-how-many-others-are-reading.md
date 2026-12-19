# 0061 — Members see how many others are reading

**Status** Accepted · **Spec** §2, §4, §16

## Context

Presence shows a document's members to each other by name: who is here, where they are reading and what they are selecting. Nobody else is in it. The realtime rules take a record only from a member, through a mirror of the member list the server keeps, because a live selection says what somebody is reading sentence by sentence, and a stranger must not learn that about anybody.

That left the members blind to everyone else. A public document, or an unlisted one whose link went round, can have readers the members never see: people signed in who aren't members, people signed out, people who came through a link, and readers of the embed page on another site. The viewer also joined presence for any signed-in reader, so a non-member's tab tried to write a record the rules always refused, a warning in the console each time.

Members wanted to know that others were reading, without anybody being named.

## Decision

1. **Members see a count, never a name.** First in the presence bar, before the people, a member sees how many readers who are not members have the document open: "3 reading". There is no caret, selection, place or name behind it, and nobody can follow it. With nobody else there by name, the bar is the count alone. Readers who are not members see nothing new.
2. **It counts reading sessions, not people.** A tab is one session, so somebody with two tabs counts twice, and a member reading signed out on another device is counted there. This is the reading clock's own unit (§2, §4): sessions are counted, people are not.
3. **It rides on the view beat, through the function.** The realtime rules can check neither a link's key nor a reader who is signed out, so the count cannot be written by the tabs themselves. `POST /view` already beats every minute while a tab is on screen and its reader active, and already proves the reader may read, key and all. When it takes a beat from a reader who is not a member and not an agent, it notes the session at `status/{docId}/readers/{sessionId}`, the value being the time. A session's last beat removes it; one that stops without saying so drops out of the count 150 s after its last beat, and the next beat prunes it.
4. **Members read it under presence's own gate, and nobody writes it but the server.** The node's read rule is the peers' rule. It has no write rule, so only the Admin SDK writes it. A member's tab counts the entries by the database's clock, not its own, and counts again when the next one's window ends, so nothing runs while nobody is counted.
5. **Only members join presence by name.** The viewer joins presence only for a member (since 0.60.1), so a non-member's tab no longer writes a record that is always refused, and the count never shows a member twice.

## Consequences

- A member learns that a document they shared is being read now, which the statistics said only afterwards.
- A count can be inflated by anyone who can read the document: each made-up session costs them a request a minute. Nothing here limits that, as nothing limits the view counts it shares a beat with.
- The count is late by up to a beat when a reader arrives, and by up to 150 s when one leaves without the tab saying so.
- A reader who is on screen but has not touched the page for five minutes stops beating, and so stops being counted, as the reading clock stops for them.
- Each beat from a reader who is not a member makes one realtime write and one indexed query for stale entries.

## What would change this

- The count being inflated in earnest. Then it is capped, or counts only readers the function has seen before.
- Members wanting to know who. That is named presence for non-members, and needs its own decision about what a stranger may learn.
- The cost of the beat's realtime write mattering at the traffic a deployment gets. Then entries are noted only on a session's first beat and its last, and the window grows to match.
