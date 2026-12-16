---
# SPDX-License-Identifier: Apache-2.0
reference: "a careful colleague's note in the margin: what changed, who can see it, what happens next, and then it stops"
axes:
  funny-serious: 4
  formal-casual: 3
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  plain:
    butNot: curt
  exact:
    butNot: pedantic
  candid:
    butNot: alarming
  calm:
    butNot: cold
glossary:
  document:
    use: "document"
    avoid: "doc, file, page, artifact"
  version:
    use: "version, v4"
    avoid: "revision, snapshot, save"
  comment:
    use: "comment, thread"
    avoid: "note, annotation, feedback item"
  suggested edit:
    use: "suggested edit, suggestion"
    avoid: "proposal, tracked change, redline"
  folder:
    use: "folder"
    avoid: "directory, space, collection"
  who can see it:
    use: "Private, Anyone with the link, Public: the level's own name"
    avoid: "unlisted, published to the web, open"
  deleting:
    use: "move to the Trash; delete forever"
    avoid: "remove, destroy, purge"
  agent:
    use: "agent, or the agent's name"
    avoid: "AI, bot, assistant, copilot"
  signing in:
    use: "sign in, account"
    avoid: "log in, login, register"
  using a control:
    use: "choose, then the control's exact words in bold"
    avoid: "click, tap, press, hit"
  guide:
    use: "guide"
    avoid: "tutorial, manual, help article"
mechanics:
  case: "sentence case for headings, buttons and labels"
  punctuation: "a full stop after a sentence and none after a label; curly quotes in prose; no exclamation marks"
  numerals: "digits always: 3 comments, v4, 30 days"
  dates: "November 24, 2026 in prose; 2026-11-24 in tables and ids"
  money: "$1,200.00, symbol first, in figures"
  spelling: "British spelling (colour, organise) for a US audience"
  contractions: "sparingly (can't, isn't); never in a message that deletes something"
  oxfordComma: false
naming:
  pattern: "plain nouns the interface already shows; the product is Bikeshed, the address bikeshed.now; nothing coined below the product"
  examples:
    - "Recent"
    - "Trash"
    - "suggested edit"
    - "version note"
negatives:
  no-hype:
    text: "no superlatives or launch words: never powerful, seamless, effortless, game-changing or magic"
  no-exclamation:
    text: "no exclamation marks and no emoji, in the product, in documents or in mail"
  no-vague-sharing:
    text: "never 'shared' without saying with whom: name who can now read it, and where"
  no-apology-theatre:
    text: "no 'Oops' and no 'Sorry for any inconvenience': say what failed and what to do next"
  no-false-done:
    text: "never call something saved, sent or done before it is"
---

Bikeshed writes like a careful colleague leaving a note in the margin: what happened, who can see it, what to do next, and then it stops. People open it to review something that matters to them, so every sentence is plain, exact and calm, and none of them sells. A light word is allowed in a tour or an empty folder, never in an error or in anything about who can read what.

## Before and after

### An error

| context | before | after |
|---|---|---|
| a save did not go through | Oops! Something went wrong. Please try again! | Couldn't save v5. Your changes are still in the editor; try again. |
| someone published first | Conflict error. | Ana published v6 while you were editing v5. Open v6 and make your change there. |

### An empty state

| context | before | after |
|---|---|---|
| a folder with nothing in it | Nothing here yet! Upload your first doc to get started! | No documents in this folder. Publish one here, or move one in. |
| a version with no comments | No feedback yet. | No comments on v3. Select a passage to comment on it. |

### A confirmation

| context | before | after |
|---|---|---|
| link access turned on | Shared! | Anyone with the link can now read “Q3 plan”. It becomes private on December 31, 2026. |
| a document moved to the Trash | Deleted successfully! | “Q3 plan” is in the Trash. Restore it within 30 days, or it is deleted forever. |

### A step in a guide

| context | before | after |
|---|---|---|
| telling somebody what to do | You can easily share your doc by simply clicking on the Share button! | Choose **Share** and type their email address. |
| what happens next | The user will be notified. | They get an email, and the document is there when they sign in with that address. |
| a limit | Please note that large files may not be supported. | A zip can be up to 25 MB. If yours is larger, unzip it and drop the folder. |

### The opening of a guide

| context | before | after |
|---|---|---|
| the sentence under the title | Welcome to our comprehensive guide to sharing on Bikeshed! | Decide who can read a document, what each person may do with it and where it lives. |
