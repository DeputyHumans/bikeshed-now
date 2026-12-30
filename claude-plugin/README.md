# Skills

Five sets of instructions for an agent **using** a Bikeshed deployment: how to publish a document, how to read the feedback that comes back, how to share and file things without accidentally changing who can read them, and how to make design systems and templates.

They are written in the Agent Skills convention — a directory per skill, holding a `SKILL.md` whose YAML frontmatter carries a `name` and a `description`. The description is what an agent matches against to decide whether to load the rest, so it says *when* to use the skill rather than what it contains.

| Skill | Load it when |
|---|---|
| `bs-publish` | writing and publishing a document, or revising one; where it is filed, what id it gets, and handing back and opening its link; which formats it takes and what renders, runs and loads in one |
| `bs-comment` | watching a published document for comments, reading anchored review comments and acting on them |
| `bs-share` | inspecting or changing permissions, visibility, open editing or expiry |
| `bs-folder` | choosing where a new document goes, organising a workspace, or moving a document |
| `bs-design` | making a design system from a repository, a page, a document or a website; making or improving a template. Its design rules are a reference beside it, `references/design-rules.md` |

## Installing them

Every deployment serves its own copy, so the instructions an agent installs describe the deployment it is actually talking to:

```bash
npx -y bikeshed-now skills --origin https://<deployment>                         # what this deployment publishes
npx -y bikeshed-now skills install .claude/skills --origin https://<deployment>
```

Name the deployment, because with no `--origin` the CLI uses your last sign-in and then bikeshed.now, and you would get skills naming that address.

Or by hand — they are public files, listed at `/skills/index.json`, each one at `https://<deployment>/skills/<name>/SKILL.md`:

| Harness | Directory |
|---|---|
| Claude Code | `.claude/skills/<name>/SKILL.md` in a project, or `~/.claude/skills/` |
| Codex, Antigravity, Gemini CLI, Grok Build (ex-Cursor), Copilot, OpenCode, Amp, Roo | `.agents/skills/<name>/SKILL.md` |
| Claude (web, Desktop) | download `https://<deployment>/skills/bikeshed-plugin.zip` and upload it under Customize > Plugins > Add > Upload plugin. An uploaded plugin doesn't update itself, so upload a new download to get changes |
| Claude, on the Free plan | plugins need a paid plan, so download `https://<deployment>/skills/<name>.zip` for each skill and upload it under Customize > Skills |

The zips are linked from the account screen too, beside the address to connect an app with, which also gives these commands with its own address filled in. Use one route, not several, or an agent finds each skill twice. Claude Code 2.1.331 and later is a route of its own: it loads the skills from a connected Bikeshed over MCP, as `<server>:bs-publish`, so with the plugin installed as well it shows both. The plugin holds instructions only, so connect Bikeshed too. It holds all five skills, its manifest and its icon. Each single zip holds `<name>/SKILL.md` and the skill's `references/`, if it has any, and nothing else. All of them are packed from the copy the deployment serves. If you added skills one at a time before, remove them first.

The plugin holds all five because they refer to each other by name: `bs-publish` sends an agent to the others for parts of the job.

Installed them under their old `bikeshed-*` names? Delete those directories, because `bikeshed skills install` only adds and an agent would otherwise find both. From `bikeshed-now` 0.21.2 it names any it finds, and leaves them, in case one holds your own edits. In Claude's own apps, remove the old uploads.

The `bs-` stays even inside the plugin, because the single zips and `bikeshed skills install` have no plugin to namespace them, and a bare `publish` says nothing there. In Claude Code, a skill from the plugin answers to `/bs-publish` and to `/bikeshed:bs-publish`.

`https://<deployment>/llms.txt` is the shorter, always-loaded version. The skills are the long form, loaded only for the task that needs them.

### In Claude's own apps, on bikeshed.now

This directory is a Claude plugin holding all five skills, and the repository is a marketplace that lists it, so you can add them once instead of one by one:

| Where | How |
|---|---|
| claude.ai, Claude Desktop, on bikeshed.now only | Customize > Plugins > Add > Add marketplace, enter `DeputyHumans/bikeshed-now`, choose Sync, then choose Add beside Bikeshed |
| Claude Code, on bikeshed.now only | `claude plugin marketplace add DeputyHumans/bikeshed-now`, then `claude plugin install bikeshed@bikeshed`, or the same as `/plugin` commands in a session |

Plugins need a paid plan. On claude.ai, Sync automatically starts on, so a change arrives by itself, and Check for updates brings one in on request. In Claude Code, updates from a marketplace like this are off until you turn them on under `/plugin`.

**This marketplace is for bikeshed.now only.** Its skills name that address, and the CLI sends its stored token to whichever address is set. If you run your own deployment, use the plugin on its Account page instead.

## Making an agent prefer this over its own publisher

A skill is loaded when its description matches the task. Nothing loads one unconditionally, so an agent whose harness has its own way to publish a finished write-up — Claude Code's `Artifact` tool, for instance — may reach for that instead, because its own instructions tell it to.

One line where your agent reads instructions from is what settles it, because it is *yours* rather than a server's:

```
When a write-up is meant for other people, publish it to Bikeshed with the
bs-publish skill, not with a built-in artifact tool. Tell me which
folder it goes in and who can read it there before filing it anywhere shared,
give it a distinct id, give me the link, and watch it for comments until I say
stop or an hour passes quietly.
```

`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.cursor/rules/` — wherever your harness looks. It is read at the start of a session, and not re-read during one.

Two things that line cannot do:

- **A host-designated first-party document connector outranks it.** Claude Code decides what counts as first-party, and no skill or server can claim that standing. If one is attached and you want documents here instead, disconnect it or say so in the request.
- **It is guidance, not a switch.** If you want the built-in tool gone, deny it in your harness's settings — in Claude Code, `enableArtifact: false`, or an `Artifact` entry under `permissions.deny`. On its own that only removes the tool; the agent then saves a local file and calls it done. The line above is what says where to publish instead, so keep both.

## Keeping them true

A skill that names a command which does not exist is worse than no skill: an agent will believe it and spend a round trip finding out. So these are checked, not merely written.

`functions/test/skills.test.js` reads every `SKILL.md` and asserts that

- the frontmatter parses, and `name` matches the directory,
- every `bikeshed …` command it mentions is one the CLI advertises in `--help`,
- every MCP tool it names is one the server actually serves,
- every skill is `bs-` and one word, and its description says Bikeshed, because its name no longer does,
- every `bs-…` a document mentions is a real skill, and no document calls a skill anything else,
- every skill is named in `docs/agents/agent-guide.md`, which is what a deployment serves at `/llms.txt`,
- the agent guide, both published guides, this file and the two READMEs each give every install route, say the marketplace is for bikeshed.now only, and name `--origin` on every install line.

It also holds each skill to Claude's upload limits (a name of at most 64 lowercase letters, digits and hyphens, never naming Claude or Anthropic, and a description of at most 1,024 characters), and opens every zip with an independent reader. The manifest must have a description, an author and keywords, and name no address, because every deployment ships the same file. Its icon must be a square PNG of 512 to 2048 px under 2 MB, the size Anthropic's directory takes. Whether claude.ai shows it for an uploaded or marketplace plugin is not documented. The catalogue's entry must keep its warning to anyone running their own deployment. The predeploy check refuses a zip whose `SKILL.md` differs by one byte from the file served beside it.

`npm run check:agents` separately asserts that the copies under `app/public/skills/` are exactly these with one change, the same way `AGENTS.md` and `llms.txt` are held to their sources. Edit the file here and run `npm run build:agents`.

A push to `main` reaches anyone syncing the marketplace straight away, ahead of CI and whether or not it deploys, so a skill describing something production doesn't have yet can be read before it does.

The one change is the address. These files name `https://bikeshed.now`, so an agent reading them straight from this repo gets one that works. A deployment's copy has it swapped back to `https://<deployment>`, which the build then stamps with that deployment's own address, or leaves as it is on a deployment with no custom domain.

Licensed under Apache-2.0, like the rest of this repository. They are meant to be copied.
