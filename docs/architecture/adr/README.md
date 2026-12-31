# Architecture decision records

Sixty-five decisions that a newcomer would otherwise re-argue in a pull request, each about thirty lines: what was decided, what it costs, and what would make it wrong. An ADR is cheap. Re-arguing a decision without one is not.

They are **historical records, not documentation**. `docs/architecture/spec.md` is normative and wins over anything here. When a decision is reversed, the ADR is marked superseded rather than edited — the point is to preserve the reasoning that was actually available at the time.

Number 0022 is unused: it was set aside for a decision that has not been made.

| | Decision | Status |
|---|---|---|
| [0001](0001-same-origin-iframe.md) | Render documents in a same-origin iframe | Accepted |
| [0002](0002-two-scope-trust.md) | Two trust scopes: global and personal | Amended by 0021 and 0066 |
| [0003](0003-server-side-markdown.md) | Compile Markdown on the server, once per version | Accepted |
| [0004](0004-email-keyed-acl.md) | Key the ACL by verified email, not uid | Amended by 0020 |
| [0005](0005-generated-rules.md) | Generate the security rules from one policy file | Accepted |
| [0006](0006-denormalized-members.md) | Denormalize membership into a flat array | Accepted |
| [0007](0007-execcommand-over-schema-editor.md) | Edit with `execCommand`, not a schema editor | Accepted |
| [0008](0008-runtime-email-rendering.md) | Render email at runtime with a lazy import | Accepted |
| [0009](0009-hand-written-mcp.md) | Hand-write the MCP server instead of using the SDK | Accepted |
| [0010](0010-crdt-for-shared-document-state.md) | Merge shared document state with a CRDT | Accepted |
| [0011](0011-document-page-through-a-function.md) | Serve the document page through a function | Amended by 0018 |
| [0012](0012-unlisted-needs-its-link.md) | An unlisted document needs its link, everywhere | Extended by 0019 |
| [0013](0013-suggestions-applied-as-an-edit.md) | Suggestions are text, applied as an edit in the approver's browser | Amended by 0015 |
| [0014](0014-oauth-for-the-agent-surface.md) | Apps connect by signing in: OAuth 2.1 beside personal tokens | Amended by 0026 |
| [0015](0015-agents-decide-as-approvers.md) | An agent decides with its owner's role | Accepted |
| [0016](0016-a-change-log-an-agent-pulls.md) | A change log an agent pulls, one per document | Amended by 0023 |
| [0017](0017-agent-management-with-owner-permissions.md) | Agents manage access with their person's permissions | Amended by 0024; amended in 0.32.0 |
| [0018](0018-keep-the-document-open-path-warm.md) | Keep the document-open path warm | Accepted |
| [0019](0019-folder-links-reach-their-subtree.md) | A folder's link reaches everything beneath it, to read | Amended by 0029 |
| [0020](0020-an-account-follows-its-google-address.md) | An account follows the address Google renames it to | Accepted |
| [0021](0021-a-documents-script-runs-only-with-consent.md) | A document's script runs only with its reader's consent | Amended in 0.32.0 and by 0066 |
| [0023](0023-attribution-names-the-credential.md) | Attribution names the credential, not the endpoint | Amended by 0054 |
| [0024](0024-deletion-goes-through-a-trash.md) | Deletion goes through a Trash | Accepted, amended by 0025 |
| [0025](0025-the-trash-empties-on-one-daily-job.md) | The Trash empties on one daily job, or sooner with an emailed code | Amended by 0029 |
| [0026](0026-an-organisation-may-connect-its-people.md) | An organisation's issuer may connect its people's apps, if the deployment trusts it | Accepted |
| [0027](0027-a-reader-lists-their-own-reading.md) | A reader lists their own reading, across documents | Accepted |
| [0028](0028-what-a-crawler-can-read.md) | What a crawler can read | Accepted |
| [0029](0029-expiry-makes-it-private-on-an-hourly-job.md) | Expiry makes it private, on an hourly job | Accepted |
| [0030](0030-agents-read-a-markdown-reading.md) | Agents read an HTML document as a Markdown reading made on read | Amended by 0042 |
| [0031](0031-a-document-can-be-embedded-in-another-site.md) | A document can be embedded in another site | Accepted |
| [0032](0032-a-quote-may-carry-a-space-where-elements-touch.md) | A reading separates text that touches, and a quote may carry the space | Accepted |
| [0033](0033-a-reading-is-kept-once-made.md) | A version's reading is kept once made, named by its bytes | Amended by 0036 |
| [0034](0034-a-reading-is-made-within-a-budget.md) | A reading is made in a worker, within a time and memory budget | Accepted |
| [0035](0035-a-place-in-a-document-has-an-address.md) | A place in a document has an address, after `#` | Accepted |
| [0036](0036-a-version-lists-its-files-each-stored-once.md) | A version lists its files, and each file is stored once per document | Accepted |
| [0037](0037-a-pages-files-sit-beside-it.md) | A page's files sit beside it; video and audio go by a short-lived Storage link | Accepted |
| [0038](0038-large-media-go-straight-to-storage.md) | Large media go straight to Storage through a server-issued session | Accepted |
| [0039](0039-the-viewer-has-an-explorer.md) | The viewer has an explorer, above the keyed viewer and remembered on the account | Amended by 0041 |
| [0040](0040-a-person-is-shown-by-a-short-name.md) | A person is shown by a short name, looked up by uid | Amended by 0054 |
| [0041](0041-view-choices-are-kept-on-the-account.md) | View choices are kept on the account, and copied into the browser | Accepted |
| [0042](0042-a-markdown-documents-address-answers-its-markdown.md) | A Markdown document's `.md` address answers its own Markdown | Accepted |
| [0043](0043-a-highlight-is-painted-not-wrapped.md) | A highlight is painted, not wrapped | Accepted |
| [0044](0044-a-document-design-is-content.md) | A document's design is content | Accepted |
| [0045](0045-a-template-is-a-document-of-its-own-kind.md) | A template is a document of its own kind | Accepted, amended by 0049, superseded in part by 0056 |
| [0046](0046-built-ins-live-in-platform-folders.md) | Built-ins live in platform folders that superadmins keep | Accepted |
| [0047](0047-artboards-download-as-images.md) | Artboards download as images | Accepted |
| [0048](0048-a-documents-address-can-change-its-id-cannot.md) | A document's address can change; its id cannot | Amended by 0053 |
| [0049](0049-a-templates-two-parts-are-tagged.md) | A template's two parts are tagged | Accepted |
| [0050](0050-a-hand-off-opens-the-agent-the-person-chose.md) | A hand-off opens the agent the person chose | Accepted, superseded in part by 0056 |
| [0051](0051-mcp-answers-both-revisions-and-serves-its-skills.md) | MCP answers both revisions, and serves its skills | Accepted |
| [0052](0052-a-save-changes-only-what-was-edited.md) | A save changes only what was edited | Accepted |
| [0053](0053-a-synced-document-has-a-file-name.md) | A synced document has a file name, and nothing else renames it | Amended in 0.53.0 |
| [0054](0054-a-folder-can-be-kept-in-step-with-github.md) | A folder can be kept in step with GitHub, and Bikeshed stays home | Amended in 0.53.0 |
| [0055](0055-a-shared-document-can-be-filed-in-its-readers-folders.md) | A shared document can be filed in its readers' folders | Amended in 0.53.0 |
| [0056](0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md) | A hand-off says its task; the channel carries the rules | Accepted, superseded in part by 0065 |
| [0057](0057-a-menu-drills-into-its-submenus.md) | A menu drills into its submenus, one level deep | Accepted |
| [0058](0058-a-bundles-own-files-are-its-authors.md) | A bundle's own files are its author's; a picture read by path comes back as one | Accepted |
| [0059](0059-errors-traces-and-releases-go-to-sentry-scrubbed.md) | Errors, traces and releases go to Sentry, scrubbed | Accepted |
| [0060](0060-a-design-may-bring-its-own-poster.md) | A design may bring its own poster | Accepted |
| [0061](0061-members-see-how-many-others-are-reading.md) | Members see how many others are reading | Accepted |
| [0062](0062-an-owner-sees-how-each-part-was-read.md) | An owner sees how each part was read | Accepted |
| [0063](0063-an-agent-sends-its-pictures-as-files.md) | An agent sends its pictures as files, not as text | Accepted |
| [0064](0064-a-page-carries-its-own-copy-of-a-designs-components.md) | A page carries its own copy of a design's components | Accepted |
| [0065](0065-a-hand-off-is-its-task-and-a-link.md) | A hand-off is its task and a link | Accepted |
| [0066](0066-a-teams-members-agree-once-to-run-its-documents-scripts.md) | A team's members agree once to run its documents' scripts | Accepted |

## Format

**Context** — what forced a choice. **Decision** — what was chosen, stated so it can be checked against the code. **Consequences** — including the bad ones. **What would change this** — the observation that should make somebody reopen it.

That last section is the one that matters. A decision with no stated reversal condition is a decision nobody can ever revisit honestly.
