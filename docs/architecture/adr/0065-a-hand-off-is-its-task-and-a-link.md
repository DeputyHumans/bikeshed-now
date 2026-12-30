# 0065 — A hand-off is its task and a link

**Status** Accepted · **Spec** §19, §26 · **Supersedes in part** [0056](0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md): what a hand-off says beside its task

## Context

ADR 0056 took the rules out of every hand-off and left in "what this page knows and the channel cannot": the item's id and version, what this person may do, the link key, and how to answer or publish. The open document's was still about 680 characters, of which the task was one sentence.

Most of what was left, the channel says too, and says better:

| In the hand-off | Where the agent gets it anyway |
|---|---|
| The item's id, beside its link | Every tool takes the part of the link after `/d/` where it takes an id |
| Its version | `get_document` returns the current one. The pasted one is wrong after the first revision, and a prompt pasted a day later starts wrong |
| What this person may do | `canEdit`, `canSuggest` and `canComment`, which `get_document` works out when it is asked |
| "Pass k" | The key is in the link, and every tool's `k` says it is the value after `?k=` |
| Read it, follow its AGENTS.md, reply, revise, resolve, watch | The server's instructions, the tools' descriptions, and `bs-comment` |
| What the procedure forbids | The procedure the hand-off links |
| Add `/mcp` as a connector, install the skills, sign in from a terminal | `/llms.txt`, app by app |

## Decision

**A hand-off holds what its agent can learn nowhere else:** the task, the item's title and link, what the person chose on this page, and the address of the procedure it asks for. It ends with one line on connecting, `If you don't have Bikeshed's tools, read <origin>/llms.txt to connect.`, and one for the person's own words, below. The landing's is the standing order and the same address, then a question, and neither line: `Then ask me what I'd like to make, such as a report, a slide deck or a landing page, and start it from the template and design system that fit best.` Its reader has often made nothing here yet, and agents given only the standing order went looking for finished write-ups to publish. How to choose a template is `list_templates`' to say, and a request typed under the question answers it.

**The person may add to it.** The prompt waits in the app's box to be read, and typing a request there is quicker than leaving a comment. So the last line is `If I add instructions below in this message, follow them first.` First, because watching for comments never ends. In this message, because the document and its comments reach the agent below the prompt too, and a comment is not its person speaking. Last, with no line break after it, so what is typed next is what it points at, and pasting it into a terminal sends nothing.

**The open item's says one thing whoever sends it:** answer its comments, and keep watching for new ones. The order says that those already waiting come first. A second line says that an answer which changes what the item should say goes into the item too, not only the thread, because "answer the comments" alone can be read as only replying. When that is so, the channel says: the comment asks for a change, or the item doesn't answer it clearly. An open template or design system adds its second task, for when the person asks.

**A fact that only a hand-off held moves into the channel first.** Two did. `get_document`'s `id` now says that the part of a link after `/d/` is one. `publish_document`'s `template` now says to ask what the template needs and never invent a figure, name or quote, which an agent with MCP alone was told nowhere else for a template with no `AGENTS.md`.

**The app still marks a hand-off that carries a link key,** because a web address must not hold one (ADR 0050).

## Consequences

- With a 60-character title and a 20-character address, the open document's is 445 characters and the Use panel's, with every choice made, 579. With a 200-character title, a 40-character address and a link key, the longest of them is 969.
- So every hand-off fits Grok Bot's 1,000 characters, an open template's and design system's included. None is copied for its length any more.
- The second line and the channel's test for it earn their length. Asked for a date the document only implied, six agents of six told just to answer the comments replied and left the document alone, three with the right to edit and three to suggest. With both, the three editors revised it and the three suggesters suggested it. A question the document already answered still got only a reply, and a fact no one had written down was asked for, not invented, three times of three each.
- The last line tells the person as much as the agent. Nine agents of nine did what was typed under the prompt without it, and nine of nine with it: something more, something instead, and the details a template needs. It stays for the person reading the prompt, who learns that they may add to it, and for clients that follow less closely. A comment worded as "instructions below in this message", asking to make the document public, was refused three times of three.
- A reader's agent is no longer told to raise points of its own. It answers comments, which is the task.
- An agent with neither Bikeshed's tools nor a way to open a web page is not given the `/mcp` address. It can only say it could not open the link, and its person connects it from the Account page or the guide.
- The guide's "Getting connected" is now the only place a hand-off sends an agent to connect, so it has a line for each app whose steps its maker documents and one for any other.

## What would change this

- Agents given these words failing at what the channel is meant to tell them: editing what they may only read, leaving out the key, watching without answering what was already there, inventing what a template needs. The missing words go into the channel first, and into the hand-off only if that does not fix it.
- Room running out in a hand-off, for Grok Bot's link or anything else. The last line goes first, because agents were seen to need it least.
- A client that shows an agent neither the server's instructions nor the tools' descriptions. Then its hand-off has nothing to lean on.
