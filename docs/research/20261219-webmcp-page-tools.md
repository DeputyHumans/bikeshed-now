# WebMCP: should Bikeshed offer page tools to the agent in a reader's browser

Snapshot of 2026-12-19, at release 0.62.0 (701a8c5c). This is an analysis for a later decision, not a design that was built: nothing in the tree registers a page tool. WebMCP changes every few weeks, so every external fact below is dated and should be checked again before anyone acts on it. Later work goes in a new dated file that links back here.

## Verdict

**Not now.** WebMCP lets a web page register JavaScript tools that an AI agent in the visitor's browser can find and call, running in the page with the visitor's own session. Of the three families of agent Bikeshed's readers use in the browser, only ChatGPT finds such tools on its own today. The API was reshaped twice in the week this was written, it ships only as a trial in Chromium-based browsers, and WebKit opposes it. The longer-term outlook improved on 16 December, when Mozilla's position became positive, but the reach today did not. Build it when one of the triggers below fires; the Stage 1 sketch says what to build.

## Where WebMCP stands

Read between 2026-12-17 and 2026-12-19.

| Fact | State |
|---|---|
| Standing | Draft Community Group Report of the W3C Web Machine Learning Community Group, dated 16 Dec 2026; not on the W3C standards track |
| API churn | Moved from `navigator.modelContext` to `document.modelContext` in May. Registration moved to `window.toolManager.registerTool()`, with a tool's description, schemas and annotations grouped under `naturalLanguageProperties` (#416, 14 Dec). Running a tool moved to `tool.execute()` (#420, 16 Dec). `getTools()` is proposed to move to `window` (#408). The `tools` Permissions Policy is to be renamed `user-agent-tools` and will then gate only exposure to the browser's own agent |
| Chrome | Origin trial from Chrome 149; ChromeStatus lists it through 166 and the stage as "Prepare to ship". No Intent to Ship has been sent. The team plans to ship the new API before 166 and keeps the old shape in the trial until then, so code written against the trial today has to be rewritten before it ships |
| Edge | Its own origin trial from Edge 150, ending in spring 2027, and "may never be enabled beyond this trial" |
| Firefox | Mozilla's position went from neutral to **positive** on 16 Dec, after the API was reworked with Mozilla into a general tool-calling primitive (#375). Mozilla still calls the plain-language tool descriptions "unsuitable for agents due to the increased prompt injection risks". Nothing has shipped |
| Safari | WebKit **opposes** it: an agent that struggles with a page points to gaps in its HTML and ARIA, and a parallel tool layer is the wrong fix. Nothing on iPhone, whatever the browser |
| Agents that find page tools on their own | ChatGPT desktop's built-in browser ("Site tools"), the ChatGPT Chrome extension (reported by a third party), Opera AI and Neon since 10 Dec (with a panel where people switch tools off), Brave Leo expected 5 Jan 2027 |
| Agents that don't | Claude in Chrome: no documented discovery, though an extension with host permissions can call a page's tools when told to, and some third-party tests saw it do so (anthropics/claude-code#76809 is open). Gemini in Chrome: announced in May, "does not support WebMCP out of the box in the stable channel" (Google, 19 Nov), still not supported on 16 Dec. Copilot in Edge |
| Evidence of benefit | Chrome reported a Shopify checkout test in which WebMCP finished 60 of 60 runs and screen automation 56 of 60 (2 Dec, seen through a secondary source) |

**Reach for Bikeshed's readers.** Readers use Claude in Chrome or the Claude app, ChatGPT desktop or its extension, and Gemini in Chrome or Copilot in Edge. Only the ChatGPT readers would benefit today, and only in Chrome or Edge on a deployment that carries a trial token for its own origin.

## What page tools would give Bikeshed

1. **Help with nothing to set up.** A reviewer who has never connected an agent gets help from the one already in their browser, with exactly their own access: summarise the open threads, say what changed since the version they last read, draft a reply. `/mcp` needs OAuth or a token first.
2. **Knowing what is on screen.** The version, slide, selection and open thread the person is looking at. `/mcp` cannot see any of that.
3. **A reliable way in for agents that drive the page.** Bikeshed is unusually hard to operate by screen. The document sits in an iframe ([ADR 0001](../architecture/adr/0001-same-origin-iframe.md)), a highlight is painted rather than being an element ([ADR 0043](../architecture/adr/0043-a-highlight-is-painted-not-wrapped.md)), and editing is `contentEditable`. Structured tools replace that guesswork, and the Shopify figures suggest they are more reliable.
4. **Rejected: hosted documents offering tools of their own.** A trusted document's script already acts as its reader, and a tool registered there would be presented to the agent as Bikeshed's.

## What they would cost or break

1. **Attribution.** A tool runs under the person's session, and the web app writes comments straight to Firestore. The rules pin `actor.channel == 'web'` on every client write (`config/templates/firestore.rules.tmpl`), which is what keeps a channel decided by the server rather than claimed ([ADR 0023](../architecture/adr/0023-attribution-names-the-credential.md)). Without a design for it, an agent's words would be recorded as the person's, and a reviewer could no longer tell which feedback came from a person.
2. **Prompt injection.** A tool's result carries other people's documents and comments, so every read tool needs `untrustedContentHint`. No page tool may share, change access or visibility, move, send to the Trash, trust a script, publish, or accept or reject a suggestion. Annotations such as `consequentialHint` are advice to the agent, not a safeguard: the spec says agents "cannot rely solely on site-asserted tool descriptions or annotations for security", and Mozilla's caveat says the same of the descriptions.
3. **Reach and upkeep.** Chromium-based browsers only, with a trial token for each deployment's origin, kept in deployment configuration and never in the tree. Nothing for Safari or iPhone. The code would follow an API that changes every few weeks.
4. **Documents registering tools as Bikeshed.** A trusted document runs on the app's origin ([ADR 0021](../architecture/adr/0021-a-documents-script-runs-only-with-consent.md)), and same-origin frames are allowed tools by default. The fix is a Permissions-Policy header that turns tools off on `/content`, `/draft`, `/thumb` and `/embed` responses, under whichever name has shipped by then (`tools` today, `user-agent-tools` next). It protects little until Bikeshed registers tools of its own, so it ships with Stage 1.
5. **Testing.** jsdom has no such API, and response headers are invisible locally (CLAUDE.md). The manual checks are Chrome with its WebMCP testing flag and Chrome DevTools MCP's experimental WebMCP tools on a kept stack, then a real deployment.

## Decisions taken by the maintainer on 2026-12-17

- **Analysis only for now.** No code change.
- **Page tools may post** comments, replies and suggestions, marked as posted by a browser agent. To keep ADR 0023 true:
  - The channel stays `'web'`, and the rules pin is untouched. A channel the client could choose would end the guarantee that a channel comes from the credential.
  - The marker is a separate field the page reports itself (working name `drafter: "browser-agent"`), like the self-reported `client` header ADR 0023 already allows, and the UI shows it as a claim.
  - It is written by one server endpoint, so there is a single place to audit it. Still to check: whether the handlers shared with `/mcp` accept the web app's Firebase ID token.
  - The marker is a lower bound. An agent that clicks the page instead of calling a tool leaves none, as is already the case today.
  - It needs an ADR amending 0023, and SPEC §17 and §19.
- **The document-response policy header ships with Stage 1**, not before.

## Triggers

Build when any one of these fires, and check them all again before Chrome's trial ends:

- **T1:** Claude in Chrome, the Claude app's browser, or Gemini in Chrome on stable finds page tools without being told to.
- **T2:** Chrome sends an Intent to Ship for the `toolManager` API.
- **T3:** two separate requests from people using Bikeshed.

## Stage 1 sketch

The tools live in the app shell, and only while a document is open: registered when the viewer mounts, removed by aborting their signal when it unmounts. Six tools at most, as the spec advises.

| Tool | Does | Reuses |
|---|---|---|
| `bikeshed_current_view` | read: the document, its version and whether it is current, the slide, the selected quote, the open thread, the person's role | viewer state, `app/src/viewer/target.ts` |
| `bikeshed_read_document` | read: the Markdown reading of the version on screen, marked untrusted | `/d/<id>.md` with the session ([ADR 0030](../architecture/adr/0030-agents-read-a-markdown-reading.md)) |
| `bikeshed_list_threads` | read: open threads with their anchored quotes, marked untrusted | the viewer's comment listeners |
| `bikeshed_go_to` | view: a slide, an `#id` or a thread | places with an address ([ADR 0035](../architecture/adr/0035-a-place-in-a-document-has-an-address.md)) |
| `bikeshed_add_comment`, `bikeshed_reply` | post, with the marker and `consequentialHint` | anchoring by quote, the shared comment handlers |
| `bikeshed_suggest_edit` | post a suggestion, when the person may suggest | the shared suggestion handler (SPEC §22) |

Nothing else, and nothing that touches the document in the frame, because decoration must never reach a document's bytes. Tests:

- registration and removal against a fake `toolManager`;
- the registered list is exactly this table, so no share, access or Trash tool can be added without the test changing too;
- posting goes only through the marker endpoint and the stored channel stays `'web'`, with a negative control that switches a tool to the direct Firestore write and watches the test fail;
- a structural test pinning the policy header.

It ships as a minor release, with the ADR, the SPEC sections, the agent guide and the public guides in the same change.

## Sources

- The specification: https://webmachinelearning.github.io/webmcp/
- The repository and its explainer: https://github.com/webmachinelearning/webmcp
- Implementation status: https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md
- General tool calling, including the Permissions Policy rename: https://github.com/webmachinelearning/webmcp/blob/main/generalized-tool-calling.md
- Pull requests #375, #408, #416 and #420: https://github.com/webmachinelearning/webmcp/pull/375, https://github.com/webmachinelearning/webmcp/pull/408, https://github.com/webmachinelearning/webmcp/pull/416, https://github.com/webmachinelearning/webmcp/pull/420
- Gemini in Chrome and page tools: https://github.com/webmachinelearning/webmcp/issues/388
- Chrome's feature status: https://chromestatus.com/feature/5117755740913664
- Chrome's WebMCP API updates: https://developer.chrome.com/docs/ai/webmcp/updates
- Microsoft's Edge guide: https://learn.microsoft.com/en-us/microsoft-edge/web-ai/webmcp
- Mozilla's position: https://github.com/mozilla/standards-positions/issues/1412
- WebKit's position: https://github.com/WebKit/standards-positions/issues/670
- Claude in Chrome and page tools: https://github.com/anthropics/claude-code/issues/76809
