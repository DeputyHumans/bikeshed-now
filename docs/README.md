# Documentation

`architecture/spec.md` is normative and supersedes every other document here, including this one. Cite it as `(SPEC §N)`.

## I want to…

| | |
|---|---|
| understand why it is shaped this way | [`architecture/overview.md`](architecture/overview.md) — start with **"What this is not"** |
| know exactly what it must do | [`architecture/spec.md`](architecture/spec.md) |
| know what it protects, and where it stops | [`architecture/threat-model.md`](architecture/threat-model.md) |
| stop re-arguing a settled decision | [`architecture/adr/`](architecture/adr/) — fifty-six records, each with its reversal condition |
| deploy or run one | [`operations/overview.md`](operations/overview.md) |
| keep folders in step with GitHub | [`operations/overview.md`](operations/overview.md#keeping-folders-in-step-with-github) to set up, turn on, check a connection, fix one and take down, and [ADR 0054](architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md) for why it is shaped this way. The guides a deployment publishes once it is open to everyone: [`content/docs-github`](../content/docs-github/bundle/index.html) for the people who connect folders, and [`content/docs-github-developers`](../content/docs-github-developers/bundle/index.html) for people working from a clone |
| change a setting | [`operations/config.md`](operations/config.md) |
| publish the terminal client to npm | [`operations/publishing-the-cli.md`](operations/publishing-the-cli.md) |
| see it working before I believe it | [`development/verification.md`](development/verification.md) — the emulator walkthrough, and what it proves |
| write a document that works well here | [`development/authoring-bundles.md`](development/authoring-bundles.md) |
| make or judge a built-in template or design | [`development/authoring-templates.md`](development/authoring-templates.md), and [`development/design-quality.md`](development/design-quality.md) for how the design rules hold them |
| drive a deployment from an agent | [`agents/agent-guide.md`](agents/agent-guide.md) — served at `/llms.txt` |
| install the Claude plugin or the skills | the guide people read, [`../content/docs-agents`](../content/docs-agents/bundle/index.html), for the step for each app, [`../claude-plugin/README.md`](../claude-plugin/README.md) for the detail |
| write or change a user guide | [`development/writing-guides.md`](development/writing-guides.md), then [`operations/overview.md`](operations/overview.md#the-guides-at-docs-and-docsdevelopers) to publish it |
| change this source | [`../CLAUDE.md`](../CLAUDE.md), and [`acf/organization.md`](acf/organization.md) for where files go |

## Layout

Timeless directories update in place; git keeps the history. `acf/`, `agents/`, `architecture/`, `assets/` (the images the root README shows), `development/`, `operations/`, `patterns/`.

Temporal directories take one dated file per entry, `YYYYMMDD-description.md`, and are never edited afterwards. `research/`, `retrospectives/`, and the five under `snapshots/`, of which `planning/` holds the plans larger changes were approved from. The rest are empty until there is something to put in them.
