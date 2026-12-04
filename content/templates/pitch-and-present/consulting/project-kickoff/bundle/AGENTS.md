<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the client and the engagement in one sentence; the date and length of the kickoff meeting; why the client is doing this now, in their own words; each objective with today's figure, the target, the date and where the figure is measured; what is in scope and what is not; who fills each role on both sides; the plan's stages and dates; how the teams will meet and decide; the risks already known; and the decisions needed first, with dates.
- **Never invent:** a baseline, a target, a date, a name, a role, a fee or a risk. An objective without a way to measure it is raised as a question, not given a number. The client's words are quoted only with their agreement.
- **Structure:** title, agenda, why now, success in numbers, scope in and out, who does what, the plan, the first two weeks, ways of working, risks, decisions needed, the close. Agreement comes before plans: the room settles what success means and what is out before it sees dates. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is what the room is agreeing to, as a sentence; each objective shows today's figure beside the target; each role has a name on both sides; each risk has what will be done about it; each decision has a date. The notes say how every figure is measured.
- **Check:** the agenda's minutes add to the meeting's length; the plan's stages add up (clinics, phases, dates in order); every date's weekday is right; a figure is the same wherever it appears; the decisions' dates come before the plan's dates that depend on them.
- **Replace every example detail:** Brennan Hollow Veterinary Group, Tallis Rowe, every person named, the nine clinics and their figures, the dates, the risks and every address and number.
- **Offer next:** a one-page engagement summary with the objectives, scope, team and dates, for the client to sign.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides for the first meeting of a consulting engagement: what success means and how it is measured, the scope, the team on both sides, the plan, how the teams work, the risks and the first decisions.

## Who reads it

The client's sponsor and team in the room, and afterwards everyone on both sides who joins the work and needs to know what was agreed.

## Rules

- Every baseline, target and date comes from the person; each objective says how it is measured.
- Scope lists what is out as plainly as what is in.
- Every role has a named person on both sides.
- Every risk has an action, and every decision a date.
- One idea per slide; the detail goes in the speaker notes.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. A change to scope, a target or a date is a decision: note who made it and when, update every slide that shows it, and publish with a note.

</working-on-the-document>
