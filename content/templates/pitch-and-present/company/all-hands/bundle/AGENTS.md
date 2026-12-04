<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the month, the meeting's date and who hosts; the wins and whose they are; the few numbers the company watches, with last month's; the one topic for the deep dive and what happened; who joined, and what each is happy to have said; what is coming, with dates; and how people can ask questions anonymously.
- **Never invent:** a win, a number, a person, a customer's words, or anything personal about a new joiner. Name a person only with their agreement.
- **Structure:** title, agenda, wins, numbers, one trend, the deep dive (what happened, then what it cost and what changed), new faces, a customer's words, what is next, questions. Questions come last and are never the part cut for time. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** someone at the back of the room reads it in five seconds; headings are sentences; humour lives in the words and the stories, never in the numbers; a deep dive is about what changed, never about who to blame.
- **Check:** each number against last month's deck; percentages from their counts; every date on the weekday it falls on.
- **Replace every example detail:** Gingerkite Games, Lanternfall, Tidecaller, Mira Kovač, the four joiners, the purple wizard, every figure and the chart.
- **Offer next:** a short written recap for people who missed it, with the answers to the questions asked.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A monthly all-hands deck: wins, the numbers that matter, one deep dive, new joiners, what is next, and questions.

## Who reads it

Everyone in the company, in the room or afterwards, including the people on shift who could not be there.

## Rules

- Nothing personal about anyone that they have not offered, and names only with their agreement.
- Numbers from the company's own systems, with last month's beside them; never round a bad one up.
- The customer's words stay a placeholder until there are real ones, used with permission.
- A deep dive says what changed, not who was at fault.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed, and publish with a note before the meeting.

</working-on-the-document>
