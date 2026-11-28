# The landing video: an invoice, start to paid

Storyboard, written 2026-11-28 for the owner's review at the end of `templates-designs`. It replaces the current explainer with one that follows a single invoice from the landing's quick start to a client's link, as the plan's "The landing" section asks. Nothing here is recorded or published until the owner accepts it; publishing the revision and pointing production at it are each asked for separately (`docs/operations/overview.md`, "Landing media").

## What it has to do

A visitor deciding whether to use Bikeshed should come away knowing three things, in this order: an agent can make a real business document here from a template, in the company's own look, in one go; people comment on the exact words and the agent answers and fixes them, labelled as an agent; and the company's look is set once and kept up to date without redoing anything. The invoice carries all three because it is the document a small business makes most often and cannot get wrong.

## Form

| | |
|---|---|
| Length | about 75 s, six beats |
| Frame | 1920 × 1080, 30 fps, H.264 MP4, the landing's three fixed files: `bikeshed-explainer.mp4`, `bikeshed-explainer.vtt`, `poster.webp` |
| Sound | none; every point is in a caption, so it works muted and autoplay is never needed |
| Captions | one line each, at most 42 characters, at least 2 s on screen, burned in nowhere: the VTT carries them, so a screen reader and a phone read them |
| Legibility | every word on screen readable at 360 px wide; the browser window is recorded at 1280 × 720 and scaled up, so interface text is large |
| Look | framed in the Bikeshed design; light scheme; reduced motion respected in every transition (cuts and short fades only) |
| The agent | a plain terminal window running a generic agent transcript, or a neutral chat panel drawn in the Bikeshed design. Never a copy of any real product's interface, name or logo |
| Data | the catalogue's own cast, all made up: Fernhill Studio invoices Larkspur Coffee Co.; addresses on `example.com`, phones in 555-01xx |

## Beats

| # | Time | On screen | Caption |
|---|---|---|---|
| 1 | 0–9 s | The landing's quick-start row. The pointer goes to **Invoice**, then **Send to your agent**; the toast says it was copied. | Start from a template. |
| 2 | 9–24 s | The agent's window. It asks for the client, the work and the rates; the reply lists three lines. It reads Documents ▸ Invoices ▸ 2026, finds INV-2026-013, publishes INV-2026-014 there and returns the link with who can read it. | Your agent fills it in and files it. |
| 3 | 24–34 s | The invoice opens in the browser, already in Fernhill's colours and type. Details shows "Fernhill · this folder's design". | In your own design, set once on the folder. |
| 4 | 34–48 s | Sam, the finance lead, selects "Project management" and comments "Add the PO number". The agent's reply appears in the thread with its agent badge; a new version lands with the PO and the totals rechecked. | Comments on the exact words. The agent fixes them. |
| 5 | 48–58 s | Share: Anyone with the link, Make private after December 3. The link is copied for Larkspur. | Send it as a link that closes after it is due. |
| 6 | 58–75 s | Fernhill's design system page. Its accent changes in the editor, previewed, saved with the note "Warmer accent". Back on the invoice, the chip says "Fernhill design updated: Warmer accent. Restyle"; the Invoices folder restyles in one go. Closing card: the wordmark and "Start from a template". | Change your look once. Every document follows. |

The poster is beat 3's frame: the finished invoice in Fernhill's design, with no interface chrome over it.

## How it is made

- **Where.** A kept e2e stack built from the worktree (`npm run test:e2e -- stack up --tree HEAD`), seeded by a script with the cast above: the Fernhill design system made from a made-up studio site, a Documents ▸ Invoices ▸ 2026 folder wearing it, INV-2026-013 in it, Sam as a member who can comment. Nothing touches production.
- **The agent's part** is real calls, not mock-ups: the transcript shows what an agent connected to the stack actually did (`list_templates`, `get_document`, `publish_document` with `template`), and its comment reply and new version are real writes, so the badge and the version are the product's own.
- **Recording.** Playwright drives the browser at 1280 × 720 with reduced motion, one take per beat, each saved as a video; the agent's window is recorded the same way. `ffmpeg` scales, trims and joins the takes, and writes the poster from beat 3's frame. The VTT is written by hand from the table above, timed to the cut.
- **Checks before the review.** Every caption timed against the cut; the cut played at 360 px wide to confirm every word is legible; captions read in Safari and Chrome; the file sizes under the current explainer's, so the landing's first load does not grow.

## What is owed after acceptance

1. Record and cut on the worktree's stack; present the cut, the VTT and the poster for acceptance.
2. On the owner's word, publish them as a new revision with `scripts/media.mjs publish`, dry run first.
3. On the owner's word, point production at the revision, then check it as the operations guide says, a real iPhone included, because the Simulator plays what a device refuses.
