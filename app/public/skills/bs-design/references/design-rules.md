# Design rules

Every rule exists to stop one way a design fails. Bikeshed's built-in designs and templates are held to every rule here, and their checks cite these ids. Read what your job needs:

- **Making a design system**: all of it, in order: §1 and §2 before you choose anything, §3 to §10 as you build, §11 for its Decisions, and §12 before you hand it over.
- **Making or reviewing a template**: §4 to §10, for its type, layout, motion, pictures, sample words, pages, decks and artboards, and the hard limits; its colours and faces come from the design that dresses it. Then D-95's tells.
- **Building a page with no template and no design**: §3 to §10.
- **Reviewing a design system**: §12, scoring it as D-80 says and reading it for D-95's tells, and §10; cite each rule by its id, and name a choice its Decisions gives a reason for as a choice.

**Portable, always.** A design system or template is applied on other hosts, by other agents, with tools you will never see, so it must work anywhere with nothing but its own files. Never make it depend on, or tell an agent to use, a particular tool, command, script, file path, plugin, connector, model or account, of the machine you make it on or of any other, and never assume whoever applies or uses it has the tools or access you had. Say what to do and what to check, not which tool does it, and ship everything it needs, its fonts, graphics and stylesheets included, as its own files.

**Placeholders in square brackets.** Write a template's placeholders in square brackets, such as [client], [date] or [Your logo], in its page and in its AGENTS.md alike, and never in angle brackets: Markdown and HTML read `<client>` as a tag, so the word does not show, and an edit in the browser adds a closing tag after it.

**How to read a rule.** Each one starts with its id and one of three labels:

- **Do**: the expected choice. If you do otherwise, say why in the design's Decisions.
- **Avoid**: a choice that usually means nobody decided anything. Make it only with a reason in Decisions.
- **Never**: no reason is good enough, wherever the rule sits. §10 gathers the ones about access and honesty.

Where a rule has a number, the number is the check. Where it has none, the check is a question a reviewer can answer yes or no by looking.

**Real material outranks every Avoid.** A person's own established brand (their faces, colours, logo, house style) is kept, even when a rule here would choose otherwise; say so in Decisions. Bikeshed's own design is the product's brand, and is kept the same way.

**Where the blocks live in a DESIGN.md.** The Overview section opens with labelled paragraphs, each on its own line: `**Purpose.**`, `**Temperament.**`, `**Stance.**`, `**Calling card.**` and, for a design held to the higher contrast, `**Contrast.** AAA`. The Typography section states `Scale ratio` and the number. A `## Decisions` section comes last, one list item per choice; a waiver is an item that starts `Waives D-NN:` and gives the reason, and the two directions you did not take are items that start `Rejected:`.

**The failures these rules prevent**, named once so every rule can point at one:

| Failure | What a reader sees |
|---|---|
| Generic | It could belong to anyone; it looks like what a generator makes when asked for "a nice page" |
| Template-shaped | Its layout is a pattern they have seen a hundred times, with this company's words poured in |
| Illegible | Small, pale, long-lined or crowded text; meaning lost in dark mode or on paper |
| Breaks on paper | Blank first pages, clipped tables, dark slabs of toner, a footer through the last line |
| Misleading | Figures, praise, clients or people that do not exist, presented as if they did |
| Loud | Several things fighting to be looked at; effects for their own sake |
| Inconsistent | Values that do not come from the system; three radii, four greys |
| Shut out | Unusable without colour vision, a mouse, steady motion, a large screen or English |
| Brittle | Beautiful with the sample text, broken by a long name, a missing photo or forty rows |
| Not itself | Swap the logo and it could be another design in the same catalogue |

## 1. The brief

**D-01 · Do · Write the Purpose first.** One short paragraph: who reads documents in this design, which kinds of documents they are (at least two), and what the reader should feel at first sight, said in a sentence of the design's own. *Why:* a design with no reader is only a palette, and every later choice needs something to be right for; a Purpose written to a formula reads as a template beside every other design's. *Check:* the Purpose names a reader, two document kinds and one feeling, and shares no sentence frame with another built-in's.

**D-02 · Avoid · Describing a direction with words every design claims.** "Clean", "modern", "professional", "sleek", "minimal" and "elegant" choose nothing on their own. *Why:* they make the brief Generic before anything is drawn. *Check:* any of them in the Purpose comes with a concrete reference that narrows it ("minimal the way a railway timetable is minimal").

**D-03 · Do · Set the Temperament before choosing anything.** Three scales: **density** 1 to 3 (how much a page holds), **tempo** 1 to 3 (how quickly the eye is moved: contrast of scale, rhythm, breaks) and **motion** 0 to 3 (0 is none at all). *Why:* the scales turn taste into decisions a second person can check, and keep a calm design from drifting loud.

**D-04 · Do · Say how far colour goes: the Stance.** One of **quiet** (colour only in type and rules), **marked** (in a few blocks), **bold** (colour carries whole sections) or **immersed** (a ground of colour). *Why:* the same palette makes four very different designs, and the Stance says which one this is.

**D-05 · Do · Give it one calling card.** The single thing a reader remembers afterwards: a rule weight, a way of setting numbers, a colour block, a margin note, a stamp, a cut corner. Name the token or effect property that carries it, so it reaches every document. *Why:* one is memorable; two compete, and the design reads as Loud. *Check:* the Calling card names its token or property, and it shows on the first screen of the design's page.

**D-06 · Do · Sort real material from placeholders.** List what the person actually has (logo, colours, faces, photographs, figures) and what you are standing in for. *Why:* real material outranks your taste, and a placeholder that is not marked becomes Misleading the day it ships.

## 2. Finding a direction

**D-07 · Do · Sketch three directions before choosing.** Two lines each. They must differ on at least two of: the ground (light, dark or colour), the type voice (serif, sans, mono, display) and the structure (strict grid, editorial columns, free composition). Record the two you did not take in Decisions. *Why:* the first idea is usually the Generic one; three far-apart sketches make it a choice instead of a default.

**D-08 · Do · Run the twin check.** Ask whether a neighbouring brief (a different company in the same field) would have produced the same design. If yes, change one decision, usually the calling card or the type voice. *Why:* the catalogue holds many designs, and each has to be told apart from the rest. *Check:* across the catalogue, no two designs share a display and text pair, sit closer than 0.08 in OKLab on primary plus ground by day or by night, have bands closer than 0.05 (a cover is mostly its band, whatever its accent), or have the same calling card.

**D-09 · Do · Run the blank-label check.** Cover the logo and the name on the first screen. It must still read as this design. *Why:* a design carried by its logo alone is a colour scheme. *Check:* a reviewer shown the catalogue with names and logos hidden picks this design out.

**D-10 · Do · Take the direction from the subject's own materials.** A bakery's paper bags and chalkboards, a surveyor's field book, a transit map, a lab report, a theatre programme. *Why:* borrowing from other websites gives Template-shaped results; a subject's real materials give a look that belongs to it.

**D-11 · Never · Wear someone else's identity.** Never the combination that identifies a brand somebody else owns: its name, logo, mascot or slogan, or its palette, typeface and layout together. A single colour or face is nobody's; the person's own brand, and Bikeshed's own design, are theirs to use.

## 3. Colour

**D-12 · Do · Define colour by role, not by hue.** Ground, raised surface, ink, muted ink, line, accent, the ink that sits on the accent, and a state colour or two. Build the steps in a perceptual space (OKLCH) so equal steps look equal. Words on a coloured ground take that ground's own ink (`on-primary`, `on-band`, `on-secondary`), never the muted grey made for the neutral ground. *Why:* roles keep a design consistent, and a document written against roles survives a change of palette; grey on colour looks dirty even where it passes contrast.

**D-13 · Avoid · Pure black on pure white.** Tint the neutrals slightly toward the accent's hue. *Why:* the full-contrast pair glares on screens and makes a design look unconsidered. *Check:* a light ground at OKLCH lightness 0.94 to 0.99, its ink at 0.15 to 0.28, both with chroma 0.004 to 0.02. An immersed design's ground is exempt.

**D-14 · Do · One accent, with a job.** Links, the calling card, and at most one highlight per screen. *Why:* an accent used everywhere stops pointing at anything, and the design turns Loud. *Check:* on the design's page at 1440 × 900 and 390 × 844, pixels within a just-visible difference of the accent cover under a tenth of the first screen. An immersed design is exempt.

**D-15 · Avoid · Gradients between hues far apart.** Especially violet into blue, violet into pink, or teal into purple, the gradients generators reach for first. A gradient should be one hue's own range, or the look of a real material (sky, metal, paper, light through glass), and say which in Decisions. *Why:* it is the quickest route to Generic. *Check:* no two saturated stops (OKLCH chroma over 0.08) more than 60° of hue apart, and no violet stop (hue 275° to 320°) with another 25° or more away.

**D-16 · Avoid · Glow.** Coloured, wide, soft shadows around cards, buttons or text, and the same light painted as a background: a soft disc or wash of colour behind a heading or a section, on a dark ground or a light one. *Why:* glow reads as generated, muddies on paper and halves the contrast of nearby text, and a spotlight says that something matters without saying what. *Check:* no shadow with a blur over 12 px in a colour of OKLCH chroma over 0.08.

**D-17 · Do · Design the dark scheme; do not invert the light one.** Lift raised surfaces by lightness rather than by shadow, lower the accent's chroma by about a quarter, and keep the ink short of white. Design the band by night as well: the brand band that covers, title slides and mastheads are drawn on is its own colour pair, `band` and `on-band`, apart from `primary`. By night it stays the day's deep band with light ink unless the design sets another under `dark`. Never make a dark cover pale to suit an ink that has to be dark. *Why:* an inverted scheme vibrates, and its accents glare; and a cover that turns pale at night is the brightest thing in a dim room. *Check:* a dark ground at OKLCH lightness 0.14 to 0.24 (never pure black), its ink at 0.90 to 0.96; the dark first screen judged as a screen of its own.

**D-18 · Do · Design the light scheme for paper.** Paper always prints the light scheme, so a dark-first or immersed design still needs a light scheme that holds on a page. Large dark fills belong to covers, decks and artboards; a letter, an invoice or a report prints on a light ground with colour in rules, bands and type. *Why:* toner, and Breaks on paper.

**D-19 · Do · Give charts their own colours.** Four to six colours for categories that colour-blind readers and a greyscale printer still tell apart, each at least 3:1 against the ground, and a ramp from the accent for quantities. *Why:* with one accent, every chart in a report or a deck invents its own colours or paints everything the same.

**D-83 · Avoid · A warm cream ground by reflex.** A faintly yellow or beige ground under an accent of another hue is the paper a design gets when nobody chose one. Tint the ground toward the accent (D-13) or toward the band every cover wears (D-17), or take its warmth from a material the Purpose names, such as newsprint, manila card or unbleached stock, and say so in Decisions. *Why:* the same cream under every palette makes a catalogue Generic and a cool accent look faded. *Check:* a light ground with OKLCH chroma 0.01 or more and a hue from 50° to 110° sits within 60° of the hue of the primary or of the band, whichever has a chroma of 0.04 or more. An immersed design's ground is exempt.

**D-84 · Avoid · Words filled with a gradient or a picture.** A heading or a figure painted through its letters (`background-clip: text`) rather than in one ink. Make the emphasis with size, weight and one colour. *Why:* every letter gets a different contrast, so one end of the word fades into its ground; forced-colours mode and many printers drop the fill altogether; and the effect is Loud. *Check:* no `background-clip: text` in a page's styles.

## 4. Type

**D-20 · Do · At most three families, each with one job.** Text, display and, if the design needs it, mono; no more than three weights of any one family. The text face ships its regular, italic and bold, so emphasis in a note is never faked. *Why:* each extra family is a voice nobody asked for, and each extra style is a file every document downloads.

**D-21 · Avoid · The faces everybody's interfaces already use, as the design's text face.** Our list: Inter, Geist, Roboto, Open Sans, Lato, Montserrat, Poppins, Nunito and Nunito Sans, Raleway, Source Sans 3, Noto Sans, Arial, Helvetica, and the system font stack. *Why:* they are excellent for software and give a design no voice, so a document set in them reads Generic. Plain uses the system stack on purpose, so that nothing is downloaded, and says so.

**D-22 · Avoid · Display faces that every launch page wore in the same season.** Our list: Playfair Display, Bebas Neue, Space Grotesk, Fraunces, Syne, Clash Display, Unbounded. *Why:* the face becomes the message, and the message is "made this year". A design may still choose one, for a reason its Purpose gives. The same holds for a style: a large italic serif headline worn to look editorial is a costume unless the Purpose is editorial or literary.

**D-23 · Do · Size and space text for reading.** On screen, body text 16 to 19 px, small text at least 12 px, leading 1.45 to 1.65, and lines of 50 to 75 characters on reading pages (tables may run wider). Bikeshed sets print type at about two thirds of the screen size, in points, so body prints at 10.5 to 12.5 pt and small text at no less than 7.5 pt. A design that declares **Contrast.** AAA sets body at 19 px or more, small text at 14 px or more, and leading of at least 1.5. Wrap for reading too: headings balance their lines (`text-wrap: balance`), so none ends on a stub, and paragraphs avoid a last line of one short word (`text-wrap: pretty`). *Why:* Illegible is the failure readers punish fastest.

**D-24 · Do · Take sizes from a scale with a stated ratio.** Between 1.125 for a dense design and 1.5 for an airy one, stated in the Typography section. Every display, headline and title size sits within 1 px (or 3 per cent) of the body size times the ratio raised to a whole power. The largest display size is at most 64 px, so a one-page document still holds it. *Why:* ad hoc sizes are Inconsistent, and the order stops being readable at a glance.

**D-25 · Do · Track type by its size.** Display sizes take −0.01 to −0.04 em and leading of 1.05 to 1.2 (tighter clips accented capitals); capitals and short labels take +0.04 to +0.12 em; running text 0 to +0.02 em, and anything above 0 says why. No tracking on scripts that join or have no capitals, such as Arabic or Chinese. *Why:* that is how type looks set by hand rather than by default.

**D-26 · Avoid · Small uppercase labels over every heading.** A tracked-out line of capitals above each title is a generator habit. Use one where the structure needs a kicker (a section number, a category), not as decoration. The same goes for a pill or badge above a headline, which looks like a button nobody can press, and for small numbers (01, 02, 03) over the sections of a page that is not a sequence. *Why:* repeated, it is Template-shaped and Loud.

**D-27 · Avoid · Monospace for anything but code, data or a deliberate technical voice.** *Why:* mono labels on a bakery's invoice say "software", which the bakery is not.

**D-28 · Do · Set numbers for their job.** Tabular figures in tables and columns of totals, so they align; a lone display figure (a statistic on a slide, the amount due) lining and proportional, so a 1 leaves no gap and a 0 never reads as an O; old-style figures only in running text, when the face has them and the voice is literary. *Why:* a misaligned total is the most-read line of an invoice, and "$I2,564.8o" is no better.

**D-29 · Never · Synthesised bold or italic.** Ship each style you use. *Why:* the browser's fake styles are visibly broken, and print differently from screen.

**D-30 · Do · Ship fonts lean and licensed.** A licence that allows embedding and redistribution, with its text shipped beside the files; a modified font whose licence reserves its name is renamed. Subset to what the documents need while keeping the figure and small-capital features, woff2, `font-display: swap`, and a fallback stack close in width that covers scripts the subset leaves out. *Check:* at most 160 KB of fonts per design.

**D-85 · Do · Make the order of type visible.** A heading differs from body text in at least two of three ways: size (1.2 times or more, within the rounding D-24 allows), weight (200 or more apart) and family. One family can carry a whole design; then size and weight do the work. *Why:* when headings differ from the text in one small way, a page cannot be scanned, which is Illegible at the scale of a page. *Check:* `headline-md` and `body-md` differ in two of the three.

**D-86 · Avoid · Running text in capitals.** Capitals suit a label of a few words, a kicker, a table header or a display line, never a paragraph, a list item, a quote or a caption that runs past one line. Write the words in their own case and set capitals with `text-transform`, so a copied sentence and a screen reader keep them as words. *Why:* capitals take away the shapes readers recognise words by, so a passage in them reads slowly and sounds like shouting. *Check:* no style sets paragraphs, list items, quotes or table cells in capitals.

**D-87 · Avoid · Justified text.** Running text sets flush at its start and ragged at its end. A printed column of 60 characters or more may justify, with `hyphens: auto` and the document's `lang` set. *Why:* a browser justifies by stretching the spaces, without the hyphenation and fine spacing a typesetter uses, so a narrow column opens gaps that run down the page in rivers, worst on a phone. *Check:* every `text-align: justify` sits inside print styles, beside `hyphens: auto`.

## 5. Space and layout

**D-31 · Do · Space from the design's scale.** Every gap, padding and margin is a spacing token, a whole multiple of one, a hairline of 1 px, a percentage for a safe zone, or a physical length for a printed sheet. *Why:* raw lengths are where Inconsistent starts.

**D-32 · Do · One focal point per screen, page or slide.** Everything else is arranged to support it. *Why:* two focal points are Loud, and none is Generic.

**D-33 · Do · Vary the rhythm.** Sections differ in height, density and arrangement, as the Temperament allows. *Why:* identical bands stacked down a page are the shape of a template, not of a message.

**D-34 · Avoid · The layouts that read as templates.** A row of three identical feature cards with an icon each; an icon in a tinted rounded square above every heading; a row of three or four large figures with small captions as the opening statement; a grid of mismatched tiles; a centred headline with two buttons above a strip of grey logos; a numbered three-step strip; three price columns with the middle one raised; a four-column footer of links. *Why:* each is Template-shaped. Use one only when the content really is three equal things, and say so.

**D-35 · Avoid · A card inside a card.** The sheet, slide or artboard a document sits on does not count. Separate any one element in exactly one way: a border, a background or a shadow. A coloured stripe down one edge of a box says "notice": keep it for a quote, a note set apart, or a state that also has a word (D-71). A thick coloured border on a rounded box fights its own corner; a hairline or a ground separates it better. *Why:* nested boxes are Loud and waste the page, and a stripe on an ordinary card makes it read as a warning.

**D-36 · Do · Work on a grid you can state.** Columns, gutter and margins, written in the Layout section, and the same on every page of a document. Covers and section dividers may break it on purpose. *Why:* a stated grid is what makes forty rows look as intended as four.

**D-37 · Do · Group by space before lines and boxes.** Proximity first; a line when proximity is not enough; a box last. *Why:* whitespace is structure, and every extra line adds noise.

**D-38 · Do · One family of corner radii.** Two or three values that suit the type (sharp for a strict serif, soft for a round sans), used consistently, and no fully round ends on everything. A box's radius stays under a quarter of its shorter side, so a small card never becomes a blob; fully round is for pills, tags and avatars. *Why:* mixed corners are Inconsistent; pills and blobs everywhere are Generic, and a big curve squeezes what is inside. *Check:* every radius short of `full` is at most 32 px.

**D-88 · Do · A heading belongs to what follows it.** The space above a heading is at least twice the space below it, so it reads as the start of its section, never as the end of the last. A heading that comes straight under its parent's heading reads as one with it, and is measured with it. *Why:* readers group by proximity (D-37), and a heading halfway between two blocks belongs to neither. *Check:* on the design's page and in the Markdown reference worn in it, every heading has at least twice the space above it that it has below.

**D-89 · Do · Keep words off the edges.** At 320 px wide, running text keeps at least 16 px from the edge of the window; in a row that scrolls sideways, the first and last card keep the page's margin; and words inside a box, a button or a tag keep padding of at least one spacing step at the sides, and a button or a tag stands at least twice as tall as the size of its words. *Why:* words pressed against an edge look cut off, and a cramped button is hard to read and to hit. *Check:* the design's page at 390 × 844 and every template at 320 px show no words or cards touching an edge.

## 6. Effects and motion

**D-39 · Do · Use effects.css only for what the tokens cannot say.** Every effect property you set has a line in Decisions. *Why:* an effect with no reason is decoration, and decoration is Loud.

**D-40 · Avoid · Frosted glass.** At most two elements per screen, never behind running text. *Why:* blur behind text costs contrast and reads as a trend.

**D-41 · Do · Shadows from one light, at most three depths.** Low opacity, neutral or ink-tinted, never coloured; on paper a hairline or nothing. *Why:* shadows from several directions are Inconsistent.

**D-42 · Do · Motion that only brings things in.** An element enters in 150 to 400 ms, a page or a slide in no more than 700 ms, a whole sequence in under a second, easing out, moving only opacity, transform, filter or background position. *Why:* motion should say "this arrived", not compete with reading.

**D-43 · Never · Motion that keeps going.** Nothing loops, and nothing moves for longer than five seconds: a document has no script to offer a pause. *Why:* constant motion beside text makes reading hard for many people and impossible for some.

**D-44 · Never · Content whose resting state is hidden.** Each animation ends at its element's own style (full opacity, no transform, no filter), and what shows with motion off, in print, in a cover or with scripts off is the whole content. *Why:* Bikeshed captures covers and prints without running anything. *Check:* every `@keyframes` either has no end frame or ends at opacity 1 with no transform and no filter.

**D-90 · Avoid · A hard offset shadow.** A solid, unblurred copy of a box pushed down and to one side is a borrowed style, the badge of one recent fashion. Use it only as the calling card, with the Calling card paragraph naming the kind of property that carries it. *Why:* by reflex it is Generic, and beside the soft depth of D-41 it is Inconsistent. *Check:* no layer of a `--shadow-*` or `--glow` property has no blur and an offset of 4 px or more, unless the Calling card names that kind of property (`--shadow-…` or `--glow`).

**D-91 · Avoid · Motion that overshoots.** Bounce, elastic or spring easing, where an element passes its mark and comes back. Ease out and stop (D-42). A playful design with motion 2 or 3 may let an entrance overshoot once, and says why. *Why:* it turns each arrival into a small performance, which a document is not, and it is Loud in motion. *Check:* no `cubic-bezier()` in a motion property has its second or fourth value outside 0 to 1.

## 7. Imagery and graphics

**D-45 · Do · Logos in every form a document needs.** On the ground, on the primary colour, on the dark ground, and in one colour, as SVG; at least 24 px tall on screen and 0.25 in on paper, with clear space of a quarter of its height around it. A logo slot names the organisation to a screen reader (`role="img"` and an `aria-label`). A built-in design's sample logo is an abstract mark with no name, so it never contradicts a document's business; draw it from the subject's own material (its trade, its tools, its place), never from a shape another built-in already uses. *Why:* a logo that only works on white breaks the first dark cover, and two designs with one mark are one design. *Check:* no two built-ins' marks share a motif.

**D-46 · Never · Distort a logo.** No stretching, recolouring outside its forms, shadows, glows, gradients, or a busy photograph or pattern behind it.

**D-47 · Do · One treatment for every image.** Natural, duotone, cut-out or illustrated: choose one, write it down, and keep it. *Why:* mixed treatments look assembled from stock.

**D-48 · Avoid · Stock clichés.** Handshakes, people pointing at screens, laptops on beaches, abstract 3D blobs. The same goes for drawings that look unfinished: a mascot drawn crudely in hand-written SVG, a scene assembled from plain circles and rectangles, and a photograph cut with a jagged or blobby mask. Use a well-made drawing or photograph, a clean crop, or nothing. *Why:* the reader skips them, they make a real business look like a template, and a rough drawing makes a finished page look like a draft.

**D-49 · Never · Emoji as icons or bullets in a design's components.** *Why:* they render differently on every system and print as boxes on some.

**D-50 · Avoid · Drawn device or browser frames around screenshots.** Use them only when the artefact is a mock-up of a device. *Why:* a fake frame around a real screenshot is Misleading about where it came from.

**D-51 · Do · Keep patterns and ornaments out from under text.** Behind headings, in margins, between sections; on paper, only lines survive. Draw a pattern so it can sit beside words: open or faint where it may meet them, and a tile large enough that one cover shows no repeat. A faint grid of lines or a run of diagonal stripes laid over a ground only to fill it is the first pattern generators reach for: take a pattern from the subject's material (D-10), and a grid only where a reader measures against it. *Why:* a pattern under body text is Illegible, and a repeat in plain view reads as wallpaper.

**D-92 · Avoid · A picture under a wash.** A photograph darkened or tinted until it is only texture behind words. If words need a calm ground, give them one beside or below the picture, or choose a picture with a quiet area for them. *Why:* a picture nobody can see still costs its bytes and its permission, and a heavy wash prints as a slab of toner. *Check:* no overlay on a picture is more than half opaque.

## 8. Words (VOICE.md and sample copy)

**D-52 · Do · Show the voice, do not only name it.** VOICE.md gives each trait a sentence written in the voice and one that is off it. *Why:* "friendly but expert" means nothing until an agent sees the sentence.

**D-53 · Avoid · Empty words in sample copy.** Our list: seamless, robust, cutting-edge, next-generation, world-class, best-in-class, revolutionary, game-changing, empower, unlock, supercharge, elevate, leverage (as a verb), synergy, solution (for a product), enterprise-grade. So are dismissals that stand in for a reason, such as calling a practice "theatre": name what does not work, and why. *Why:* they fill a sentence without saying anything, which is Generic in prose.

**D-54 · Avoid · Buttons and links that do not say what happens.** "Learn more", "Get started", "Click here", "Submit", "Discover". Name the action and the object: "Send the invoice", "See the March figures". *Why:* a reader should know what a click does before making it.

**D-55 · Avoid · The tells of generated prose in sample copy.** Em dashes as the default joint (use a comma, a colon or a full stop), lists of exactly three by habit, "not just X, but Y", clipped pairs that turn each point into a slogan ("Not a tool. A partner."), rhetorical questions as headings, a colon before every reveal, Title Case Headings. A person's own house style is real material and is kept. *Why:* readers recognise the pattern and stop trusting the content. Bikeshed's built-in sample copy has no em dashes at all.

**D-56 · Never · Placeholders that announce themselves, or details that belong to someone.** No "John Doe", "Jane Doe", "Acme" or "Lorem ipsum" in finished sample content. Made-up people and businesses get believable names; their contact details come from ranges kept for fiction: `example.com` addresses, telephone numbers 555-0100 to 555-0199, and tax, company or bank numbers written as obvious patterns (`00-0000000`) or the published test numbers of a standard. *Why:* a template whose example looks fake teaches people to keep the fake, and a believable number may be a stranger's.

**D-57 · Do · Sample content that could be real.** Operational figures (line items, totals, dates, durations) that add up and exist; lengths in proportion to real use; more entries than most people need, so editing means deleting. Claims about results, markets or customers go in brackets (D-73). Humour belongs to the voice and the names, never to the facts. *Why:* sample content is the first test of Brittle.

**D-58 · Do · Keep what reads as human.** Plain verbs, concrete nouns, sentences of mixed length, the occasional very short one. *Why:* it is what distinguishes a voice from a style guide.

**D-93 · Avoid · The same words twice in one box.** A card whose label, title and button repeat one word, or a heading whose first sentence says it again. Say it once, where it does the most. *Why:* repetition fills the space without adding anything, which is Generic in prose.

## 9. Documents, print, decks and artboards

**D-59 · Do · Pages are sheets.** A page meant for paper is a Letter sheet whose padding is its margin: at least 0.6 in on every side, and wide enough that the text keeps the measure of D-23 (or a sidebar or a second column takes the width). The sheet's size lives in one pair of custom properties beside its `@page` size, so changing both makes it A4. A document of more than one sheet numbers each sheet in its own footer, written into the sheet (`2 / 3`). *Why:* a page set for the screen alone Breaks on paper.

**D-60 · Do · Print whole.** Type in points, which the design sets (D-23), so a template sets no print size of its own; headings stay with what follows; rows, roles, cards and totals stay whole; table header rows repeat on every page; a wide table wraps or moves to a landscape sheet and never runs off the page; a link whose words are not its address shows the address in print. *Why:* half a table row on the next page is unreadable, and a printed link with no address goes nowhere.

**D-61 · Do · Decks are one idea per slide.** 16:9, printed one slide to a 13.333 × 7.5 in page. Body text at least a twenty-second of the slide's height (32 px on a 720 px slide, 48 px on 1080); the detail in speaker notes. A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document. Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too. *Why:* a slide read aloud from is a document set too small.

**D-62 · Do · Artboards at their exact size, inside their safe zone.** Social posts and ads: text at least 32 px for every 1080 px of width, and nothing that matters in the outer 5 per cent; tall stories and short videos also keep the top 14 per cent and the bottom 20 per cent clear (35 per cent where the platform lays captions over it). Screen mock-ups follow the platform: on a phone, body 16 px and labels at least 12 px; in a web app, body at least 14 px and labels at least 12 px. *Why:* platforms crop, shrink and cover the edges, and what was legible at full size disappears in a feed.

**D-63 · Do · Every Markdown element styled.** Headings one to six, paragraphs, lists and task lists, tables, quotes and callouts, inline code and code blocks, rules and images, in light, dark and print. *Why:* an agent writes all of them, and the one left unstyled is the one that looks broken. *Check:* the Markdown reference document, worn in the design, has no element left at the browser's own style.

**D-64 · Do · Test with awkward content.** A name three times the usual length, three times the rows, an empty section, a 12-digit total, a name in a non-Latin script, a paragraph in a right-to-left language, a 60-character address with no break in it, a long compound word, a portrait photograph in a landscape slot, and a missing image. Then look for what broke: text that runs out of its box or under another element, a page that scrolls sideways, an image slot showing nothing or a broken icon. *Why:* that is what real documents contain, and it is where Brittle shows.

**D-65 · Do · Write for every language.** Set `lang`; lay out with logical properties (start and end, not left and right) so a right-to-left document mirrors; keep a fallback that covers other scripts; and transform case only where the language allows it (German ß and Turkish i do not survive a blanket uppercase). *Why:* a design that works only in English is Shut out for everyone else.

**D-66 · Never · Content only on hover or only with scripts.** *Why:* readers on phones and printers, and Bikeshed's own covers, never see it.

**D-96 · Do · A design's own poster opens on its cover.** A design system may bring a `poster.html`, its author's page showing how to use it. The first screen of that page is the design's cover, met most often at the size of a card. In its first 1280 × 612 it holds the design's ground (its band, or its paper for a quiet design), its logo, its name in the display face as large as it fits, one sentence on who it is for, one button that says what it does (D-54), and the calling card where the eye goes first (D-05, D-32). Patterns stay clear of the words (D-51), and no device or browser is drawn around any of it (D-50). A cover is taken still, in the light scheme and with no script, so an idea that moves is also drawn on the page at its most telling moment, open or halfway: a closed menu tells nobody anything. Whatever opens, opens without a script, by the browser's own popover or disclosure, from the keyboard too, and closes with Escape; a script of the design's own may only add to it (D-66). *Why:* most people meet a design as a card in a list, and choose or pass it there. *Check:* with scripts off, in light and with its motion finished, the first 1280 × 612 reads as this design with its name covered (D-09) and holds everything above; and at 390 px wide nothing runs off the side.

**D-97 · Do · A design's own poster is built to be picked up.** Another agent reads the poster as its author's own implementation and copies from it. So every component it shows, with its markup, its styles and its script, and every picture is a file of its own, in a folder named for what it is, and each file or folder has its line in AGENTS.md: what it is, what it needs beside it and how to use it. No script is written into the page, and no library is brought in. A page keeps the components it copied when it changes design, so every colour of the design's own that one uses has a fallback from the vocabulary, a ground and its words as a pair that passes contrast: `var(--color-water, var(--color-band))` with `var(--color-on-water, var(--color-on-band))`. Words on the component's own picture, which does not change, fall back to a fixed colour. A component has one classic script file at most; it finds its own markup, is not missed when it does not run, and loads nothing by an address written in it. Its class names and attributes are what copied markup relies on, so a change that breaks them is a new component. *Why:* a component buried in a page gets rewritten from memory, and comes out different each time. *Check:* copy one component's files into a folder beside a blank page that links the design's stylesheet: it looks and works as it does on the poster. Then link a stylesheet that defines only the vocabulary: its grounds and words still show.

## 10. Hard limits

Each of these is a Never. They are about access and honesty, and they hold in every design and template.

**D-67 · Never · Text that fails contrast.** Every ink on every ground it sits on passes 4.5:1, or 3:1 for text of 24 px or 18.66 px bold and larger, in both schemes: body and muted ink, links and error text on the ground and on the raised surface; the ink on the accent; the ink on the second colour; text over a gradient, judged against its worst stop. A design that declares **Contrast.** AAA passes 7:1 and 4.5:1.

**D-68 · Never · Boundaries and focus that vanish.** The border that marks an input, a button or a focus ring keeps 3:1 against what is beside it.

**D-69 · Never · Hidden focus, or small targets.** Focus is visible on every interactive element, drawn as an outline of at least 2 px that survives forced-colours mode; targets are at least 44 px on interactive templates.

**D-70 · Never · Links told apart by colour alone.** In running text a link is underlined, or keeps 3:1 against the body ink and gains a second cue on hover and focus.

**D-71 · Never · Meaning by colour alone.** A state, a status or an error also has a word or a shape.

**D-72 · Never · Motion under reduced motion, or in print.** Everything stands still.

**D-73 · Never · Invented proof.** No made-up results, testimonials, reviews, ratings, client logos, certifications or awards in sample content. Those slots say what goes there, in brackets: `[Customer quote]`, `[Logo]`, `[Figure from your report]`.

**D-74 · Never · A real person's likeness, or someone else's identity (D-11),** in a built-in design or template.

**D-75 · Never · Anything fetched from another site.** Fonts and images ship in the bundle, under licences that allow it.

**D-76 · Never · An image without alt text.** A decorative image takes an empty `alt`.

**D-77 · Never · Words baked into images.** Except a logo, text stays text: readable, searchable, translatable.

**D-94 · Never · Heading levels that skip.** Each heading is at most one level below the heading before it: a second level under the first, a third under a second, never from a second straight to a fourth. Choose a level for its place in the outline, and its look from the type roles. *Why:* screen readers move through a page by heading level, so a skipped level is a missing floor. *Check:* in the page's markup no heading is more than one level below the heading before it.

## 11. Decisions

**D-78 · Do · Give every major choice a reason.** The ground, the type pair, the accent, the calling card, each effect, each waiver and each rejected direction gets one item in Decisions. A waiver names the rule it waives: `Waives D-21: Plain downloads nothing, so it uses the reader's system face.` *Why:* a reason is what lets the next person keep the design coherent.

**D-79 · Do · Reasons point at the Purpose or the Temperament.** "Because it is elegant" is taste; "because the readers are site foremen reading on a phone in daylight" is a reason. *Why:* only the second survives the next change.

## 12. Review and handover

**D-80 · Do · Have it scored before you hand it over, by someone who did not make it.** Render the design's page at 1440 × 900 and 390 × 844, light and dark, and a fixed set of documents worn in it: an invoice, a CV, a deck, an artboard and the Markdown reference, on screen and in print. A reviewer with fresh eyes scores six axes from 1 to 5: **Intent** (it serves its Purpose), **Flow** (the eye knows where to go, in what order), **Craft** (spacing, type and detail are finished), **Character** (unmistakably itself), **Economy** (nothing without a reason) and **Fit** (it holds on a long page, on paper, on a slide and with awkward content). The verdict, in this order: **rethink** if Intent or Character is 2 or less; **rework** if any other axis is 2 or less; **polish** if any axis is 3; **ready** only when every axis is 4 or more.

**D-81 · Do · A handover list, every yes with its evidence.** Yes or no for: the blocks are written; checks are clean; contrast passes in both schemes; print is clean; the twin and blank-label checks pass; the awkward-content test passes; the list of tells (D-95) is clear, or each tell left has its reason; the hard limits hold. Each yes names where it was seen (a file and line, or a screenshot). *Why:* a yes without evidence is a guess.

**D-82 · Do · Say what is still a placeholder, and offer the next step.** The logo, the photographs, the figures: name each, and offer to replace it with the person's own.

**D-95 · Do · Read the work for the tells before you hand it over, and after every change.** These are the patterns that make a page look generated, gathered from the rules above. Run down them on the renders of D-80. In a design or template you made, fix each one or give it a reason in Decisions. In one somebody else made or owns, report each tell you see with its rule id and offer the fix, and change only what you were asked to: their own brand and every choice their Decisions gives a reason for are theirs, so name those as choices, not as faults.

| Look for | Rule |
|---|---|
| Violet into blue, or any gradient between far hues; glow, a halo or a spotlight behind content | D-15, D-16 |
| Grey words on a coloured ground; cream under a cool accent; words filled with a gradient | D-12, D-83, D-84 |
| A value the design does not hold: a colour, face, size, radius or gap that none of its tokens give | D-12, D-20, D-24, D-31, D-38 |
| An interface face as the text face; a display face of the season; an italic serif headline by reflex | D-21, D-22 |
| Small, pale or long-lined text; a heading ending on a stub; a paragraph ending on one word | D-23 |
| A headline too big for its page; letters crushed together or spaced out | D-24, D-25 |
| A label, a pill or a number over every heading | D-26 |
| Headings that hardly differ from the text; capitals in running text; justified text | D-85, D-86, D-87 |
| Identical cards, icon tiles over headings, a row of big figures, three steps, a strip of logos | D-34 |
| A card in a card; a border and a shadow on one box; a stripe down one side; a thick border on a rounded box | D-35 |
| Corners rounded into blobs; the same gap everywhere | D-38, D-33 |
| A heading nearer the block above than its own; words or cards against an edge; cramped padding | D-88, D-89 |
| Frosted glass; a hard offset shadow; motion that loops or overshoots; content hidden until it moves | D-40, D-90, D-43, D-91, D-44 |
| Stock scenes, rough or shape-built drawings, jagged masks; a grid or stripes as filler; a picture under a wash | D-48, D-51, D-92 |
| Text out of its box or under another element; an empty image slot | D-64 |
| Empty words and dismissals; buttons that hide what they do; em dashes and clipped slogans; the same words twice | D-53, D-54, D-55, D-93 |
| A skipped heading level; text that fails contrast | D-94, D-67 |
