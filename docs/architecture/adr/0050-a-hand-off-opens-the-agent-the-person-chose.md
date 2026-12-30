# 0050 — A hand-off opens the agent the person chose

**Status** Accepted, superseded in part by [0056](0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md), which gives Grok Bot the same words as every app and ends its lean prompt · **Spec** §13, §19, §26

## Context

Every "Send to your agent" button copied a prompt, or opened the share sheet on a touch device, and left the person to find their agent and paste it. By December 2026 most desktop agents document a link that opens them with a prompt already in the box. There are eight buttons that hand work to an agent: the viewer's toolbar, a card's menu, the Use panel, a template card, a public gallery's card, Design…'s "make it design-aware", Make a template's "general template", and the landing's "Copy instructions".

## Decision

**A split button.** The main part does what the person last chose: copy the prompt, or open an app with it filled in. The caret lists Copy prompt and every app. Picking one hands the prompt over that way at once and makes it the choice on every hand-off button, until something else is picked. Where a menu has no room for a caret (a card's ⋮ menu, the viewer's condensed bar) there are two entries, "Send to <app>" and "Send to another agent…", which opens the same list as a dialog.

**Only links that fill in and never send.** An app is listed only if its maker documents a link that puts a prompt in its box for the person to read and send. A hand-off says what an agent may do with somebody's document, and the person reads it before it goes. Dated 2026-12-01:

| App | Link | Limit | Its maker says |
|---|---|---|---|
| Claude, Claude Cowork, Claude Code in the Claude app | `claude://claude.ai/new?q=`, `claude://cowork/new?q=`, `claude://code/new?q=` | 14,000 characters | "the prompt field is prefilled with that text so you can review and send it"; "truncated to roughly 14,000 characters" (support.claude.com, "Open Claude Desktop with a link") |
| Claude Code in a terminal | `claude-cli://open?q=` | 5,000 | "The prompt is populated but not sent until you press Enter." "Maximum 5,000 characters." (code.claude.com/docs/en/deep-links) |
| Claude Code in VS Code | `vscode://anthropic.claude-code/open?prompt=` | 5,000 | "The prompt is pre-filled but not submitted automatically." (code.claude.com/docs/en/vs-code) |
| Claude Code on the web | `https://claude.ai/code?prompt=` | 8,000-character link | "Pre-fill sessions" (code.claude.com/docs/en/web-quickstart) |
| Codex, listed as ChatGPT, the app its link opens | `codex://new?prompt=` | 8,000-character link | "It doesn't send the prompt automatically." (learn.chatgpt.com/docs/reference/commands) |
| Antigravity, Google's agent app (added 2026-12-29) | `antigravity://open?prompt=` | 8,000-character link | "Open the App with a pre-filled prompt using antigravity://open?prompt=<text>" (antigravity.google/docs/features); "open a new conversation with the prompt filled in for you to review and send" (its changelog, 2.29.0) |
| Cursor (Grok Build) | `cursor://anysphere.cursor-deeplink/prompt?text=` | 8,000-character link | "Deeplinks never trigger automatic execution." The limit was 8,000 until 2026 and is 10,000 now; the lower one serves both (docs.grok.com/build/agents-window/reference/deeplinks) |
| VS Code Agents | `vscode://agents/new?prompt=` | 8,000-character link | "Opening the URL doesn't submit the prompt." (code.visualstudio.com/docs/configure/command-line, VS Code 1.140) |
| GitHub Copilot app | `https://github.com/copilot/app/launch?open=` and the encoded `ghapp://session/new?prompt=` | 8,000-character link | "To prepare a prompt without selecting a repository, omit repo and supply prompt"; "Nothing is sent until you review and submit the prompt." (docs.github.com, "Using deep links to open the GitHub Copilot app") |
| Grok | `https://grok.com/?q=` | 8,000-character link | "Links that prefill a question now ask you to confirm before it's sent." (grok.com release notes, 2026-09-05). The parameter's name is not documented; it is listed by decision, and is checked by hand before each release that changes it |
| Grok Bot | `grokbot://app/v1/prompt?text=` | 1,000 | "up to 1,000 characters … it isn't sent until you send it … Line breaks become spaces." Without an id it opens the person's primary Bot (docs.x.ai/grok-bot/deep-links) |

Left out:
- ChatGPT, Gemini, Microsoft Copilot, Perplexity and Mistral on the web: none documents a prompt link, and several changed or locked theirs after security reports.
- Cline: undocumented, and it starts the task on its own.
- Goose: its recipe links send.
- Antigravity IDE: it registers a scheme of its own, and documents no prompt link.
- Zed: documented only in a release note, and left out by decision.
- Windsurf (Devin Desktop), Kiro, JetBrains, Warp, LM Studio, Roo Code, Kilo Code and Continue: none has a prompt link.

**The clipboard first.** Opening an app also copies the whole prompt, inside the press. No browser can tell whether an app is installed, and an app that is not there leaves the person a prompt to paste. A prompt longer than an app's link takes is copied, and nothing opens. Cutting it short would cut the AGENTS.md rule off its end.

**No link key in a web address.** A prompt can carry the link key that opened a document, a credential for it. A custom scheme hands the link to an app on this computer. A web address goes to a server, and the browser's history keeps it; GitHub's page says not to put secrets in its links. So a keyed prompt is never put in a web address: it is copied, and the toast says why.

**Grok Bot's lean prompt.** Grok Bot's link holds 1,000 characters, and a hand-off is about 1,500, of which the AGENTS.md rule is 792. Its link gets the hand-off without the rule, and with "To connect to Bikeshed" cut to the line that names the guide. That is 927 characters at the longest measured: a 200-character title, a 40-character address, a link key and a 28-character origin. Cutting the rule alone left templates and designs at up to 1,176. From 2026-12-03 every hand-off opens with watching for comments (SPEC §26 "What it says"), and the lean prompt keeps that order: every hand-off fits at the longest, at up to 997 characters, but an open template's or design system's, which carries two tasks, watching and revising it and making something from it, by its person's decision. That one comes to up to 1,290 at the longest and is copied for Grok Bot, with nothing opened and the toast saying why; at a 60-character title and a 20-character address it comes to at most 960, and opens. A document's hand-off still says to read it with `get_document` and follow its AGENTS.md, and `get_document` hands the agent the rule with it. This is the one exception to SPEC §26 "The rule", by decision. The clipboard still gets the whole prompt.

**One choice, on the account.** Signed in, the choice is `users/{uid}.view.agent`, beside the workspace's other view choices (ADR 0041), so it follows the person to every device. The rules already let the person write `view`. Signed out, it is kept in this browser (`bshd-agent`): the public galleries and the landing hand off too, and a choice that went at every reload would be no choice. It is a choice the visitor made, and it tracks nothing, so it needs no consent. This is the one view choice a signed-out visitor keeps. At sign-in, an account with no choice of its own takes this browser's. Every button in a tab reads the same store, and another open tab takes a new choice when it next loads, as ADR 0039 has it for the explorer.

**Touch keeps the share sheet.** These links open desktop apps. On a phone or a tablet the button shares, as before, whatever was chosen, and offers no caret.

**Each app's own mark.** An app is shown with its own mark, in its maker's colours, drawn from the maker's own file, unaltered but for unique ids. On a button in the accent colour it uses the maker's variant for a dark ground. It is hidden from assistive technology, because the name beside it says the same. NOTICE names each one.

| Mark | Its maker's guidelines |
|---|---|
| VS Code | "OK: Using the icon to link to our website"; "Use the following button formats: Open in VS Code"; the white icon "only when there isn't enough contrast otherwise" (code.visualstudio.com/brand) |
| GitHub's Invertocat, for the Copilot app, whose link is a github.com address | "Use a permitted GitHub logo to link to GitHub"; "should only appear in white, black, or in few cases grey or green" (brand.github.com/foundations/logo). The Copilot icon alone needs permission, so it is not used |
| Grok | "Use our Marks only to accurately refer to us or our services"; "only use our logos exactly as provided" (spacexsi.com/legal/brand-guidelines). The file is the official kit as captured in September 2025: today's download refused an automated fetch, and comparing it with a copy fetched by hand is owed |
| Cursor | Its brand page offers its marks as "Resources to represent Cursor consistently and accurately", and states no other rule (cursor.com/brand) |
| Claude's six entries: the Claude Spark, and on the accent Claude's rounded app icon | "You may only use our trademarks as specifically permitted by us and only in materials we approve beforehand"; "No alterations of our trademarks (changes to color, font, proportion, or otherwise) are permitted" (anthropic.com/legal/trademark-guidelines). Used by decision without that approval, exactly as the press kit provides it; no colour is changed, so the accent shows the app icon, Ivory on Clay, rather than a recoloured Spark |
| Codex: OpenAI's Blossom, the only mark OpenAI publishes (there is no Codex mark) | "Don't: Use the logo without permission"; "Use the logo exactly as provided"; "DON'T add any colors to the Blossom" (openai.com/brand). Used by decision without that permission, black, and white on the accent. Drawn to the Blossom's own bounds, because the file's clear space would leave it seven pixels wide at 15 |
| Antigravity's symbol, in full colour, and Google's white file on the accent | Its press page offers the files, and an "Open in Antigravity" button to "Add … to your README, docs, or website" (antigravity.google/press). Google's general brand pages list product icons among what to ask about first. Used by decision without asking |

Grok Bot shows the robot: it has no mark on its maker's pages.

**Using Claude's, OpenAI's and Google's marks without their approval is a known risk, taken by decision**, so that the people choosing an agent recognise it. Each maker can ask for its mark to be taken out, which is a change to `marks.tsx` alone.

## Consequences

- No browser says whether an app took a link. A person whose app is not installed sees "Opening ChatGPT" and nothing else happen, then finds the prompt on their clipboard. Claude Code's terminal link also needs one interactive `claude` session first, and its toast says so.
- A browser may ask the first time whether to open an app, as it does for any such link. Firefox may show an error page for a scheme no app has registered.
- The catalogue is `app/src/agent/targets.ts`, defined once. An app that changes its link, or withdraws one, is a change there and here.
- Grok Bot's agent is not told the AGENTS.md rule in its prompt. It learns it from `get_document`, as every agent does that reads a document.

## What would change this

- **The list:** add an app when its maker documents a link that fills in and never sends, and remove one when its maker withdraws or changes that. Add the web chats if their makers document a prompt link that does not send.
- **Grok Bot:** give it the whole prompt if its link comes to hold it.
- **Marks:** take Claude's, OpenAI's or Google's out if its maker asks, or keep them on its approval; remove any mark whose maker's guidelines change to forbid it.
