# 0057 — A menu drills into its submenus, one level deep

**Status** Accepted · **Spec** §7, §20, §21, §27

## Context

The viewer's ⋮ held everything without a slot of its own, and between 0.37 and 0.53 eight features each added rows to it: GitHub's three links, Design…, Instructions for agents…, Make a template from this…, the notes switch, Try it on a document…, Share… for every member, Images…. For the owner of a synced Markdown document with eight versions it was 28 rows under three headings, about 1000 CSS px tall, so on a laptop it scrolled inside itself. One heading, *This document*, held sixteen rows of six kinds. Its last eight rows were versions, which Details already lists and the version chip already opens. Share…, Fork and Forks… repeated a button or chip on the bar beside it. Trash had no separator before it.

Removing rows was not enough. Downloads come in up to five forms and settings in three, and each is a choice made rarely and in one go.

## Decision

1. **`Menu` takes one level of submenus.** A row with `items` ends in a chevron and has `aria-haspopup="menu"`. Choosing it, or → on it, **replaces the list** with its rows under a row that goes back, named for the submenu, and the menu's accessible name becomes the submenu's. ←, Escape and that row go back with focus on the row that opened it, and Escape at the top closes the menu as before. The panel keeps its width on the way in and is placed again, so one that opened upward keeps its foot by its trigger. The type allows no submenu inside a submenu.
2. **Drill-in everywhere, not a flyout.** The same code serves a mouse, a keyboard and a finger. A flyout would need hover intent, a second panel placed beside the first, flipping to the left at the window's edge where ⋮ sits, and a different behaviour again on a phone.
3. **A submenu of one row is that row** (`submenu`, `viewer/menu.ts`), and a submenu of none is not drawn. A step that hides a single choice is a step for nothing.
4. **The viewer's ⋮ is five groups divided by separators, and no headings:** reading (Download ›, the slide link, the two switches), changing it (Rename…, Upload a new version…, Settings ›), sharing and copies, about it (Details…, Activity…, Open on GitHub ↗), and Trash. `Menu` draws no separator first, last or beside another (`tidySeparators`), so a group that comes out empty leaves no line.
5. **Download ›** holds the HTML, the Markdown source, the .zip, the image or images, and on a phone Print. **Settings ›** holds Design…, Instructions for agents… and Marking on exports….
6. **No versions in ⋮.** Details lists every one with who published it. A member's menu calls it *Details and versions…*, because only members are shown versions there.
7. **The menu does not repeat a button the bar shows.** `viewerMenu` lists Share… and Fork… for everyone they apply to, and the toolbar removes whichever it draws (`withoutShown`), on a phone whichever its row has room for. Forks… is the fork chip's, and on a phone it is listed for a document that is a fork or has been forked.
8. **A synced document has one Open on GitHub ↗,** to the page its View opened. GitHub's own page has Edit and History on it, and a synced folder's header already says Open on GitHub ↗.

## Consequences

- The owner of a synced Markdown document sees 11 rows in five groups, about 400 px tall, instead of 28 rows in about 1000 px.
- Downloading, and changing a design, the agents' instructions or the marking, takes one more click or key than before.
- Editing a synced document on GitHub, or reading its history there, takes one more click, on GitHub's page.
- A reader who used ⋮ to jump between versions now opens Details, or the version chip, and picks one there.
- Every other menu in the app draws as before. `tidySeparators` applies to them too, which changes nothing for a menu that had no stray separator.
- `docOnGitHub` returns only `view`, and the rule that offered Edit only for a page went with it.

## What would change this

- People who cannot find a download or a setting: a session in which somebody opens ⋮ and closes it without finding Download or Settings. Then those rows come back to the top level, and the separators carry the grouping.
- A second level wanted anywhere. Drill-in nests badly past one level, so that would reopen flyouts.
- ⋮ growing past thirteen rows again for any reader, as `viewer/menu.test.ts` measures it. Then another group becomes a submenu, or a row leaves for the bar or a dialog.
