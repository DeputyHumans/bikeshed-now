# The built-in catalogue: 26 templates and 6 designs

Spec, written 2026-11-28 for the owner's review at the end of `templates-designs`. It is pass 1 of the catalogue's three ("Made in three passes", `20261124-templates-and-designs.md`). Pass 2 is six exemplars, one per category. They are written and marked ✅ below, under `content/templates/`. Pass 3 is the other twenty templates, built to these pages.

Each page gives a template's reader and the moment it serves, its sections in order, its format and length, and its default design. Then come both parts of its `AGENTS.md`, what an agent must never invent, what it offers next, and the made-up people its example uses. The bar every built-in meets is in the plan, "The catalogue". It is not repeated here.

## What every template shares

So that the pages below stay short, every template, and every `AGENTS.md`, also does the following:

- **Ask before inventing.** Every `AGENTS.md` opens "Making a document" with what to ask. Its "Never invent" line names the facts the template's reader relies on. Inventing anything about the person, their company or their client is out everywhere.
- **Replace every example detail.** That covers names, numbers, dates and addresses. Use writes the chosen title into `<title>` and clears the description (plan, "Templates").
- **Keep the ids.** Sections keep their `id`s, because comments anchor to them. Markdown gets them from headings, so the headings stay.
- **The working part is lean.** Under 25 lines, with the four headings What this is, Who reads it, Rules, When you change it. It never restates Bikeshed's own rules. It is copied into every document made from the template.
- **Offering next is an offer.** An agent offers the next document with the facts in hand. It never makes one unasked.
- **Dates and money.** Dates are written US-style ("November 3, 2026"), amounts in US dollars, and invoices and quotes show two decimals. Prose uses British spelling.
- **Layout.** Styling goes only through the vocabulary (SPEC §25). Print-only `pt` sizes are the one exception. Tables use `font-variant-numeric: tabular-nums` where numbers line up. Decks are sibling `<section class="slide" id>`s, 16:9, sized to the window, which they grow past on a phone, and print one slide to a landscape page.

## The cast

Every example is invented, and the examples are linked, so that a trial can follow one company's facts from document to document.

| Who | What they are | Used by |
|---|---|---|
| **Fernhill Studio LLC**, Tacoma, WA: Maya Ortiz, principal; billing@example.com | A two-person brand and web studio | Invoice, Quote, Client proposal, Case study |
| **Larkspur Coffee Co.**, Olympia, WA: Priya Shah, operations director; ap@example.org | Four cafés, Fernhill's client | The same four |
| **Aisle Nine**: Ana Ruiz (CEO), Sam Okafor (CTO), Lee Park (sales) | A seed-stage startup selling daily ordering to independent grocers | Pitch deck, Investor update, Board review, One-pager |
| **Halcyra**: Chris Novak (CEO), Jordan Lee (engineering lead), Noor Haddad (customer success), Sasha Ivanova (finance), Morgan Ellis (engineering), Jules Moreau (support lead), Riley Chen (new support engineer) | A 40-person company making appointment software for physiotherapy clinics | Plan and decide, Run the team, Deck, Announcement |
| **Dana Kim**, Portland, OR: dana@example.com | A product designer applying to Halcyra | CV, Cover letter |

Telephone numbers are 555-01xx. Bank details are "Example Bank", routing number 000000000, account number 0000 0000. Tax ids are 00-0000000.

## The index

| Category | Template | Format | Design | |
|---|---|---|---|---|
| Sell and bill | Invoice | HTML page, print | Plain | ✅ landing |
| | Quote | HTML page, print | Plain | |
| | Client proposal | Markdown | Editorial | landing |
| | Case study | HTML page | Editorial | |
| Raise and report | Pitch deck | HTML deck | Bikeshed | ✅ landing |
| | Investor update | Markdown | Plain | |
| | Board review | HTML deck | Bikeshed | |
| | One-pager | HTML page, print | Editorial | |
| Plan and decide | Proposal | Markdown | Bikeshed | ✅ |
| | Product requirements | Markdown | Bikeshed | |
| | Design doc | Markdown | Technical | |
| | Decision record | Markdown | Technical | |
| | Launch plan | Markdown | Bikeshed | |
| | Quarterly goals | Markdown | Plain | |
| Run the team | Meeting notes | Markdown | Plain | |
| | Weekly update | Markdown | Plain | |
| | Agent work report | Markdown | Plain | ✅ landing |
| | Operating procedure | Markdown | Technical | |
| | Onboarding plan | Markdown | Plain | |
| | Job description | Markdown | Editorial | |
| | Post-incident review | Markdown | Technical | |
| | Research report | Markdown | Editorial | |
| Share and present | Deck | HTML deck | Bikeshed | ✅ |
| | Announcement | Markdown | Editorial | |
| Career | CV | HTML page, print | Classic | ✅ |
| | Cover letter | HTML page, print | Classic | |

Default designs: Plain 8, Bikeshed 6, Editorial 6, Technical 4, Classic 2. Accessible is the default for none, and every template must work in it.

---

## Sell and bill

### Invoice ✅

`content/templates/sell-and-bill/invoice/`

- **For:** the client who pays, and their accounts team.
- **Moment:** work is delivered or a milestone is met, and the seller asks to be paid on terms the client can check line by line.
- **Format:** HTML page, print first. One A4 or Letter page where the items fit; the example's nine items do. On a phone each line item stacks, its numbers on one line beneath it.
- **Design:** Plain.
- **Sections:** header (seller, number, amount due and due date) · From · Bill to · Invoice details (number, issue date, due date, PO, currency) · line items (description and detail, quantity, unit price, amount, a Taxable tag) · totals (subtotal, each tax line on its base, total, deposit, amount due) · Terms · How to pay · Notes.
- **Example:** INV-2026-013 from Fernhill Studio to Larkspur Coffee Co.: nine lines, a $16,480.00 subtotal, state and local sales tax on $1,060.00 of taxable items, a $16,564.80 total, a $4,000.00 deposit and $12,564.80 due on December 3, 2026.
- **Making it:**
  - Ask for the client, the PO, the items, the dates, the terms and the currency. Ask where seller and buyer are, which tax rules apply, and the fields those rules require.
  - Take the seller's details from the design system's `AGENTS.md`, or ask.
  - Number it after the last invoice in the folder, and ask when there is none or the sequence is unclear.
  - Compute every amount exactly, and recheck.
  - Title it "Invoice INV-…, <client>" and file it under Documents ▸ Invoices ▸ <year>.
  - The first publish offers "Anyone with the link", made private 30 days after the due date.
- **Working on it:** recompute everything after any edit, and the amount at the top matches. Never change a tax rate, tax id, bank detail or PO unasked. Never renumber a sent invoice. No compliance claims or tax advice. One page.
- **Never invent:** a tax rate, tax id, bank detail, PO, price, quantity, date, or the seller's details.
- **Offers next:** nothing unasked.

### Quote

`content/templates/sell-and-bill/quote/`

- **For:** a prospective client deciding whether to go ahead.
- **Moment:** after a call or a client proposal: a price they can accept by a date.
- **Format:** HTML page, print first, one page (two for a long scope). It is built from the invoice's styles, so the two look like one set.
- **Design:** Plain.
- **Sections:** header (number, valid-until date, total) · From · For · Quote details (number, date, valid until, the proposal it follows) · scope in two sentences · line items, with optional items marked and kept out of the total · totals · payment schedule (for example 40% on acceptance) · Assumptions · Exclusions · How to accept.
- **How to accept:** "Reply to accept, or say so in a comment on this section, by <date>". Never an Accept button or a link that pretends to be one, because Bikeshed has none.
- **Example:** Q-2026-021 from Fernhill Studio to Larkspur Coffee Co., for the website's second phase: online ordering pages, a photography day and three months of support. Seven lines, one of them optional, valid for 30 days.
- **Making it:** ask for the scope, prices, validity, payment schedule and tax rules. Continue the folder's quote numbering (Q-2026-022 after 021). Compute exactly; optional items never reach the total. Carry the client's details from the proposal when there is one.
- **Working on it:** recompute after any edit. Once accepted, write "Accepted on <date> by <name>" at the top and stop changing prices. A price changed after sending is a new version with a note.
- **Never invent:** a price, rate, tax rate, discount, validity date or delivery date.
- **Offers next:** an invoice from it once accepted (client, items and PO carried across), and a deposit invoice if the schedule asks for one.

### Client proposal

`content/templates/sell-and-bill/client-proposal/`, a landing card.

- **For:** a client deciding whether to hire you.
- **Moment:** after a discovery call and before a quote. The client comments on the passages they question, which is where Bikeshed is strongest.
- **Format:** Markdown, screen first, prints cleanly; two to four pages.
- **Design:** Editorial.
- **Sections:** title and one line (for whom, deciding what, by when) · Your situation (the client's problem in their words, quoted) · What we propose · What you get (deliverables table: deliverable, what it is, when) · Timeline · Price (summary table; "a formal quote follows") · Assumptions · Out of scope · Relevant work (short, with no superlatives) · Next step (one action and a date).
- **Example:** Fernhill Studio's proposal to Larkspur Coffee Co. for a new brand and website, priced at the $16,480.00 the invoice later bills, so a trial can go from proposal to quote to invoice.
- **Making it:**
  - Ask for the client's problem in their own words, from the brief or the call notes, and for the deliverables, dates, price, assumptions and exclusions.
  - Write to the client as "you". Promise work, never results.
  - The price matches the quote that follows.
- **Working on it:** the client's words stay theirs. Answer a questioned passage in its thread, then revise that passage. Prices and dates change together wherever they appear.
- **Never invent:** the client's words, a result or guarantee, a past client or testimonial, a price, a date.
- **Offers next:** a quote with the same items and prices.

### Case study

`content/templates/sell-and-bill/case-study/`

- **For:** prospects judging whether you can do the same for them.
- **Moment:** a project has ended well and the customer has agreed to be named.
- **Format:** HTML page, screen first, prints on one or two pages.
- **Design:** Editorial.
- **Sections:** headline (the result, in the customer's approved numbers) · At a glance (customer, sector, size, what was done, how long) · The challenge · What we did · Results (each figure with its period and source) · In their words (a quote they said, attributed, with their approval) · Work with us.
- **Example:** Fernhill Studio and Larkspur Coffee Co.: a new brand and website; online orders up 38% in the three months after launch, approved by Priya Shah.
- **Making it:** ask what the customer approved for publication and what is confidential. Ask for the quote word for word, and whether they approved it. Every result carries its period and source.
- **Working on it:** an approved quote or number is never edited without the customer. Anything new needs their approval first.
- **Never invent:** a number, a quote, a customer, a logo, or a permission.
- **Offers next:** an announcement.

## Raise and report

### Pitch deck ✅

`content/templates/raise-and-report/pitch-deck/`, a landing card.

- **For:** investors deciding whether to take a meeting.
- **Moment:** the round opens. The same deck is sent ahead of meetings and shown in them.
- **Format:** HTML deck of twelve 16:9 slides. Screen first; prints one slide to a landscape page.
- **Design:** Bikeshed.
- **Sections:** title · problem · solution · why now · market · product · traction · business model · competition · team · financials · the ask.
- **Example:** Aisle Nine's $2.5M seed round. The market is built bottom-up (38,000 stores × $3,600), traction is $13,800 in monthly revenue from 46 stores, and use of funds adds up to the round.
- **Making it:**
  - Ask for each slide's facts with their sources and dates. Leave out, or mark, any slide the person has no number for.
  - Each heading is the slide's point, written as a sentence. Figures are sourced. No superlatives; competitors are described in words they would accept.
  - Check the arithmetic, and keep a figure the same on every slide it appears on.
- **Working on it:** numbers only from the founders. A figure changes on every slide it appears on, with its arithmetic rechecked. Keep the order.
- **Never invent:** a number, customer, quote, source, competitor's figure, team member or advisor.
- **Offers next:** a one-pager with the same facts.

### Investor update

`content/templates/raise-and-report/investor-update/`

- **For:** investors and advisors, monthly.
- **Moment:** the first week of each month: keeping them informed, and asking for specific help.
- **Format:** Markdown, the length of an email; one or two pages.
- **Design:** Plain.
- **Sections:** title (company and month) · In short (three lines) · Highlights · KPIs (table: metric, this month, last month, change) · Lowlights · Asks (specific: who, what, by when) · Cash and runway (cash, net burn, months of runway) · Thanks.
- **Example:** Aisle Nine, November 2026. Monthly revenue is $13,800, up from $11,400 (+21.1%); 46 stores, up from 38; $1,210,000 in cash, a $64,000 net burn, 18.9 months of runway.
- **Making it:** ask for this month's numbers and their sources. Read last month's update in the folder and keep its KPIs, their definitions and their order. Compute every change exactly. Lowlights are never left out.
- **Working on it:** never estimate a number. A KPI's definition changes only with a line saying so. Recheck the change column after any edit.
- **Never invent:** a metric, a customer, cash, runway, or an investor's name.
- **Offers next:** nothing.

### Board review

`content/templates/raise-and-report/board-review/`, grown from `content/deck-quarter-review/`, which stays as it is.

- **For:** the board, quarterly.
- **Moment:** sent three days before the board meeting, so that the meeting is spent on decisions.
- **Format:** HTML deck of about ten 16:9 slides.
- **Design:** Bikeshed.
- **Sections:** cover · agenda · the quarter in three numbers · metrics against plan (table) · wins · misses, with causes · cash and runway · next quarter's goals · decisions needed (each a question, with options and a recommendation) · appendix.
- **Example:** Aisle Nine's board review for Q3 2026.
- **Making it:** ask for plan and actuals and their sources. Keep last quarter's metric definitions. Write each decision as a question with its options and a recommendation.
- **Working on it:** numbers only from the company. Misses are stated plainly. After the meeting, record each decision on its slide.
- **Never invent:** a number, a board member's view, or a decision.
- **Offers next:** nothing.

### One-pager

`content/templates/raise-and-report/one-pager/`

- **For:** partners and investors meeting the company for the first time.
- **Moment:** a first introduction, often forwarded.
- **Format:** HTML page, print first, exactly one A4 or Letter page.
- **Design:** Editorial.
- **Sections:** name and what it does in one line · The problem · What we do · For whom · Why it works (three proof points) · Traction (three dated numbers) · Team (three people) · What we are looking for · Contact.
- **Example:** Aisle Nine.
- **Making it:** use the pitch deck's facts when one is in the folder. Every number is dated. Write it to fit the page, never by shrinking the type.
- **Working on it:** one page. Numbers stay in step with the deck.
- **Never invent:** a number, customer, partner or quote.
- **Offers next:** nothing.

## Plan and decide

### Proposal ✅

`content/templates/plan-and-decide/proposal/`

- **For:** the team deciding.
- **Moment:** one change needs a yes or no from named people by a date.
- **Format:** Markdown, screen first; two to four pages.
- **Design:** Bikeshed.
- **Sections:** title · one line saying who decides what by when · facts (author, deciders, decision date, status) · The problem (evidence first) · The proposal (what it costs, when it happens, how we will know it worked) · Alternatives considered · Risks · The ask.
- **Example:** Noor Haddad asks Halcyra's leadership to move support from personal inboxes to a shared help desk, at $1,140 a month ($13,680 a year).
- **Making it:** ask what is to be decided, by whom and by when, with the evidence, costs and alternatives. Every alternative has a reason it lost, and every risk has what is done about it. The ask is one question a reader can answer yes or no, with what happens either way. Check the costs.
- **Working on it:** the ask stays one yes-or-no question with its date. A changed cost or date changes everywhere it appears. After the decision, record it at the top and stop editing.
- **Never invent:** evidence, a price, a date, a decider, or an alternative nobody weighed.
- **Offers next:** a decision record.

### Product requirements

`content/templates/plan-and-decide/product-requirements/`

- **For:** product and engineering, agreeing what to build.
- **Moment:** before design and build begin; the product, design and engineering leads sign it off.
- **Format:** Markdown, screen; three to six pages.
- **Design:** Bikeshed.
- **Sections:** one line (what, for whom, by when) · Problem, with evidence · Users and what they are trying to do · Goals and success measures (baseline, target, date) · Requirements (table: ID, requirement, must or should, how we test it) · User flows · Out of scope · Open questions · Release plan · Sign-off.
- **Example:** Halcyra's waitlist for cancelled appointments: clinics fill 40% of same-day cancellations from a waitlist.
- **Making it:** every requirement is testable ("When…, then…"), marked must or should, and given a stable ID (R1, R2…). Success has a baseline and a target.
- **Working on it:** an ID is never reused or renumbered. A changed requirement keeps its ID and says what changed. Moving a requirement between must and should needs the product lead's comment.
- **Never invent:** research, a number, or someone's sign-off.
- **Offers next:** a design doc.

### Design doc

`content/templates/plan-and-decide/design-doc/`

- **For:** engineers reviewing a technical approach.
- **Moment:** before building something that is hard to undo.
- **Format:** Markdown, screen; three to eight pages, with code and diagrams in fenced blocks.
- **Design:** Technical.
- **Sections:** summary · context · goals and non-goals · the design (components, data, interfaces, failure modes) · alternatives rejected, with reasons · security and privacy · rollout and rollback · testing · open questions · decision log.
- **Example:** Halcyra's reminder delivery with retries and a second provider.
- **Making it:** ask for the constraints and the systems already in place. Non-goals are explicit, failure modes are named, and every rejected alternative has its reason.
- **Working on it:** decisions go in the log with their dates. An open question is closed only on the decider's comment. Code compiles, or is labelled pseudocode.
- **Never invent:** a benchmark, an interface's behaviour, a library's capability, or a reviewer's approval.
- **Offers next:** a decision record.

### Decision record

`content/templates/plan-and-decide/decision-record/`

- **For:** everyone later who asks why.
- **Moment:** a decision has been made and should outlive the meeting.
- **Format:** Markdown, one page.
- **Design:** Technical.
- **Sections:** title ("Decision: …") · status (proposed, accepted, or superseded by …), date and deciders · context · options compared (table: option, for, against, cost) · the decision · consequences, good and bad · what would change it.
- **Example:** Halcyra sends reminders through one provider, with a second as a fallback.
- **Making it:** one decision per record. The options are in a table, the consequences include the costs, and the record ends with what would reverse it.
- **Working on it:** an accepted record is never rewritten. A new record supersedes it, and the two link to each other.
- **Never invent:** a decider, a date, or an option nobody considered.
- **Offers next:** nothing.

### Launch plan

`content/templates/plan-and-decide/launch-plan/`

- **For:** the launch team.
- **Moment:** four to eight weeks before a launch.
- **Format:** Markdown, screen; two to four pages.
- **Design:** Bikeshed.
- **Sections:** goal (one, measurable) · audience · message (one sentence and three proof points) · channels (table) · timeline (table: date, what, owner) · owners · success measures and targets · risks and what we do · launch-day checklist · review date.
- **Example:** the Halcyra waitlist launch, February 2027.
- **Making it:** every task has an owner and a date, and every measure has a target.
- **Working on it:** keep the timeline current; a date that slips moves with a note.
- **Never invent:** a date, owner, target, or a channel's reach.
- **Offers next:** an announcement.

### Quarterly goals

`content/templates/plan-and-decide/quarterly-goals/`

- **For:** the team, for one quarter.
- **Moment:** the start of a quarter, and each monthly check-in.
- **Format:** Markdown; one or two pages.
- **Design:** Plain.
- **Sections:** quarter and team · up to three objectives, each with a table of key results (key result, owner, baseline, target, score at each check-in) · what we will not do this quarter · how scoring works.
- **Example:** Halcyra's support team, Q1 2027.
- **Making it:** no key result that cannot be measured. Each has a baseline, a target and an owner. At most three objectives with four key results each.
- **Working on it:** scores are added at check-ins and never changed afterwards. A target moves mid-quarter only with a note.
- **Never invent:** a baseline, target, score or owner.
- **Offers next:** nothing.

## Run the team

### Meeting notes

`content/templates/run-the-team/meeting-notes/`

- **For:** the people who attended, and those who did not.
- **Moment:** straight after the meeting.
- **Format:** Markdown; one or two pages.
- **Design:** Plain.
- **Sections:** meeting and date · attended, absent · Decisions · Actions (table: action, owner, due) · notes by topic, brief · Open questions · Next meeting.
- **Example:** Halcyra's weekly product meeting, December 1, 2026.
- **Making it:** from a transcript, only what was said. A decision is recorded only where someone decided. Every action has an owner and a date, and the agent asks for any that is missing.
- **Working on it:** attendees may correct the notes. Nothing is added that was not said. Actions are marked done with their date.
- **Never invent:** a decision, an owner, a due date or a quote.
- **Offers next:** a decision record for each decision that deserves one.

### Weekly update

`content/templates/run-the-team/weekly-update/`

- **For:** the team and the founder.
- **Moment:** the end of each week.
- **Format:** Markdown, one page.
- **Design:** Plain.
- **Sections:** week · In short (three lines) · Done (each linked to evidence) · Next · Blocked (and what would unblock it) · Asks · numbers, optional.
- **Example:** Halcyra support, the week of November 30, 2026, by Jules Moreau.
- **Making it:** ask for the week's links. Nothing unverified is called done, and every item links to its evidence.
- **Working on it:** past weeks are never rewritten; a correction is a dated note.
- **Never invent:** progress, a link or a number.
- **Offers next:** nothing.

### Agent work report ✅

`content/templates/run-the-team/agent-work-report/`, a landing card.

- **For:** the person who asked an agent to do something.
- **Moment:** the agent has finished, or stopped, and hands back.
- **Format:** Markdown, screen; two to five pages with command output.
- **Design:** Plain.
- **Sections:** one line (who asked, when, what it covers) · facts (asked by, done by, when, honest status) · What was asked (their words, then each task with what done means) · Summary (task, status, evidence) · What was done (commands and output) · Checks run · What was not done, and why · Decisions waiting on you · Files changed · How to undo.
- **Example:** an agent moves Halcyra's reminders service to a new date library for Jordan Lee: four of five tasks done, one blocked on staging access, three decisions waiting.
- **Making it:**
  - Usually nothing to ask. Report real output, trimmed but never reworded.
  - A task is done only when a check shows it. Say whether a check was seen to fail without the fix.
  - Each decision gives the options, a recommendation, and what happens until it is answered.
  - Never paste a secret.
- **Working on it:** nothing unverified is called done, and every claim cites its evidence. Output stays verbatim. A decision's answer goes under its question.
- **Never invent:** a command, an output, a result, a link, a count or a time.
- **Offers next:** nothing.

### Operating procedure

`content/templates/run-the-team/operating-procedure/`

- **For:** whoever does the task next, perhaps for the first time.
- **Moment:** a task that is done rarely, or under pressure, and must be done the same way each time.
- **Format:** Markdown, screen and print (it is used at a desk); one to three pages.
- **Design:** Technical.
- **Sections:** purpose · when to use it, and when not · roles · before you start (access, tools) · steps (numbered, each one action and a check: "you should see …") · if a step fails (table: what you see, what to do, who to call) · afterwards (verify, record) · owner and next review date · changes.
- **Example:** Halcyra's procedure for restoring a clinic's deleted appointments.
- **Making it:** take the real steps from someone who has done the task. Each step is one action with a check. Name where a credential is kept; never paste one.
- **Working on it:** only tested steps go in. A changed step moves the review date.
- **Never invent:** a step, a command, a path, a role or a phone number.
- **Offers next:** nothing.

### Onboarding plan

`content/templates/run-the-team/onboarding-plan/`

- **For:** a new hire, and their manager.
- **Moment:** the week before someone starts.
- **Format:** Markdown, screen; two or three pages.
- **Design:** Plain.
- **Sections:** welcome, from the manager · before day one · day one · week one · 30, 60 and 90 days (outcomes, not tasks) · people to meet (table: who, why, when) · access to get (table: system, who grants it, by when) · how success looks · who to ask.
- **Example:** Riley Chen joins Halcyra as a support engineer on January 4, 2027.
- **Making it:** ask the manager for the role, start date, buddy and access. Milestones are outcomes.
- **Working on it:** the hire may tick items off. The plan changes with the manager's agreement. It holds no personal data beyond name and role.
- **Never invent:** a person, a system, a date or a goal.
- **Offers next:** nothing.

### Job description

`content/templates/run-the-team/job-description/`

- **For:** candidates deciding whether to apply.
- **Moment:** a role opens.
- **Format:** Markdown, screen; one or two pages.
- **Design:** Editorial.
- **Sections:** title, location, type and pay range · about us (three lines) · the impact you will have · what you will do · must-have (few) · nice to have · pay and benefits · how we hire (steps and timing) · how to apply.
- **Example:** Halcyra's senior support engineer, remote in the US, $118,000 to $142,000.
- **Making it:** ask where the role is based, because rules on showing pay ranges differ by place. Ask for the real range. Use inclusive wording: no "rockstar", no gendered words, no years-of-experience gate the job does not need. A must-have is truly required.
- **Working on it:** the pay range and requirements change only with the hiring manager. Keep the hiring steps accurate.
- **Never invent:** a pay range, benefit, requirement or team size.
- **Offers next:** an onboarding plan for the person hired.

### Post-incident review

`content/templates/run-the-team/post-incident-review/`

- **For:** the team, and customers when a summary is shared.
- **Moment:** within a week of an incident.
- **Format:** Markdown, screen; two to four pages.
- **Design:** Technical.
- **Sections:** summary · impact (who, how many, how long) · timeline in UTC (table) · how it was found · causes (conditions, not people) · what went well · what went badly · where we were lucky · actions (table: action, owner, due, ticket) · customer summary, optional.
- **Example:** Halcyra's reminders sent twice on November 18, 2026.
- **Making it:** blameless: write about systems and conditions, never about a person. Take times in UTC from the logs, and count impact from the data.
- **Working on it:** a timeline correction cites its log. Actions are updated with their status. Names never appear among the causes.
- **Never invent:** a time, a count, a cause or a customer's words.
- **Offers next:** nothing.

### Research report

`content/templates/run-the-team/research-report/`

- **For:** whoever decides next.
- **Moment:** a study is finished and its answer needs to outlast the presentation.
- **Format:** Markdown, screen; three to six pages.
- **Design:** Editorial.
- **Sections:** the question · the answer in short · method (who, how many, when, how they were chosen) · findings, each with its evidence and source · confidence for each finding, and why · what we still do not know · implications · appendix (sources, interview guide).
- **Example:** Halcyra's "Why clinics leave in their first 90 days": 18 interviews and a year of cancellation data.
- **Making it:** every finding cites its source. Quotes are word for word and anonymous unless permission was given. Confidence and sample size are stated.
- **Working on it:** a finding is never made stronger than its evidence. New evidence comes with its source.
- **Never invent:** a quote, a source, a statistic or a participant.
- **Offers next:** a proposal.

## Share and present

### Deck ✅

`content/templates/share-and-present/deck/`

- **For:** any audience.
- **Moment:** a talk, an all-hands, a review: read before or after as well as presented.
- **Format:** HTML deck of eleven 16:9 slides. Screen first; prints one slide to a landscape page.
- **Design:** Bikeshed.
- **Sections:** title · agenda · section divider · bullets · figure (inline SVG bar chart) · quote · section divider · comparison · one number · next steps (with a decision) · closing.
- **Example:** Morgan Ellis's all-hands talk at Halcyra, "Smaller releases, fewer surprises", January 2027.
- **Making it:** ask for the audience, what they should know or decide, the length and the material. One point per slide, as its heading. At most five bullets. A figure carries an `aria-label` stating its values, and its source. Delete the kinds of slide the talk does not need.
- **Working on it:** one point per slide. A chart's bars and its `aria-label` change together. Slide ids stay stable.
- **Never invent:** a number, a quote, a name, a chart's data or a date.
- **Offers next:** nothing.

### Announcement

`content/templates/share-and-present/announcement/`

- **For:** customers, or the team.
- **Moment:** something changes for the reader.
- **Format:** Markdown, one page.
- **Design:** Editorial.
- **Sections:** headline (what changes) · what changes for you · who it affects · when · what you need to do (or "nothing") · why · where to ask.
- **Example:** Halcyra's "Waitlists are here", to clinics, February 2027.
- **Making it:** the reader's change comes first, with its date and any action. No hype. A price change is stated plainly, with the new figure.
- **Working on it:** once it is sent, a correction is marked as one ("Updated February 10: …").
- **Never invent:** a date, a price, a feature or a customer's words.
- **Offers next:** nothing.

## Career

### CV ✅

`content/templates/career/cv/`

- **For:** a hiring manager deciding whom to interview.
- **Moment:** applying for a named role.
- **Format:** HTML page, print first, exactly one A4 or Letter page. Experience is the main column, with the short sections beside it; on a phone they stack.
- **Design:** Classic.
- **Sections:** name, target role, contact · Profile · Experience (newest first; role, organisation, dates, place, outcomes) · Skills · Education · Talks and writing · Volunteering · Languages.
- **Example:** Dana Kim, senior product designer, Portland, OR, with four roles from 2015 to now.
- **Making it:**
  - Ask for the target role first, then the person's own history.
  - Every bullet is an outcome, not a duty, starting with a verb, at most four to a role. The profile is three sentences written for the target role.
  - No photo, age or marital status. If it runs over a page, cut the oldest bullets, never the type size.
- **Working on it:** never invent or round up anything. Outcomes, not duties. One page. Contact details are the person's own.
- **Never invent:** an employer, title, date, number, result, qualification, skill or language.
- **Offers next:** a cover letter for the same role.

### Cover letter

`content/templates/career/cover-letter/`

- **For:** a hiring manager.
- **Moment:** sent with the CV, for one role.
- **Format:** HTML page, print first, one page. Its letterhead matches the CV's.
- **Design:** Classic.
- **Sections:** letterhead (the CV's name and contact) · date · recipient (name, title, company) · greeting · opening (the role, and why this company, in a sentence) · two paragraphs, each matching a need in the job ad with evidence from the CV · closing (availability, thanks) · sign-off.
- **Example:** Dana Kim to Halcyra, for the senior product designer role.
- **Making it:** ask for the job ad. Use only facts from the person's CV or their own words. Tailor it to the ad, in under 350 words.
- **Working on it:** the same facts as the CV, on one page. When the hiring manager's name is unknown, write to "the hiring team".
- **Never invent:** anything about the person or the company, or a hiring manager's name.
- **Offers next:** nothing.

---

## The designs

Each design ships a full DESIGN.md, a VOICE.md, an AGENTS.md and its fonts (OFL, subset, with `OFL.txt`), and passes AA on every vocabulary pair, light and dark. The designs are being built under `content/designs/` at the same time as this spec. These pages say what the catalogue needs from each. Where a design's own files make a different choice, the files are what ships.

### Bikeshed

- **For:** the house brand. Decks, and planning documents that a team argues over.
- **Look:** Bikeshed's own palette, held to `app/src/brand/tokens.ts` by a parity test. Bikeshed Sans. The mark and wordmark.
- **Default for:** Pitch deck, Board review, Proposal, Product requirements, Launch plan, Deck.
- **Voice:** from the repository's copy rules: plain, exact, warm; no hype, no exclamation marks; British spelling in prose.
- **Its AGENTS.md:** use it as it is. Its mark and wordmark go only on Bikeshed's own documents. Never restyle a document unasked.
- **Must survive:** both decks' 16:9 slides, a primary-coloured section divider in light and dark, and tables of figures.

### Classic

- **For:** CVs, letters, and anything printed and read on paper.
- **Look:** a text serif (Source Serif 4 or an equal) with restrained colour: one dark accent and warm neutrals.
- **Default for:** CV, Cover letter.
- **Voice:** formal and plain; first person for the writer.
- **Its AGENTS.md:** made for print. Never shrink the type to make a page fit.
- **Must survive:** one-page CVs on A4 and Letter, small labels at 7.5 pt in print, and tabular figures in a serif.

### Plain

- **For:** everyday agent output, invoices and quotes.
- **Look:** system fonts with no font files, neutral greys and one accent.
- **Default for:** Invoice, Quote, Investor update, Quarterly goals, Meeting notes, Weekly update, Agent work report, Onboarding plan.
- **Voice:** brief and factual.
- **Its AGENTS.md:** the design to use when nothing else applies.
- **Must survive:** dense tables, code blocks, and amounts in tabular figures.

### Technical

- **For:** design docs, decision records, procedures and incident reviews.
- **Look:** IBM Plex Sans and Plex Mono; compact spacing; code and tables as first-class citizens.
- **Default for:** Design doc, Decision record, Operating procedure, Post-incident review.
- **Voice:** precise, with times in UTC and units always stated.
- **Its AGENTS.md:** code blocks keep their language; diagrams are text or inline SVG.
- **Must survive:** long code lines (they scroll; they never widen the page), timelines in tables, and numbered steps with checks.

### Editorial

- **For:** articles, case studies, research and the documents a client reads.
- **Look:** a display serif over a text face, with generous measure and spacing.
- **Default for:** Client proposal, Case study, One-pager, Job description, Research report, Announcement.
- **Voice:** warm and direct, written to the reader as "you".
- **Its AGENTS.md:** headlines say the point; pull quotes only with permission.
- **Must survive:** quotes, a one-page one-pager in print, and long-form reading on a phone.

### Accessible

- **For:** public documents, education, and readers with low vision.
- **Look:** Atkinson Hyperlegible; a larger base size; AAA contrast where a pair allows; underlined links; no motion.
- **Default for:** no built-in. It is chosen, and every template must work in it.
- **Voice:** short sentences and common words, each term explained on first use.
- **Its AGENTS.md:** keep link text descriptive and headings in order. Never convey meaning by colour alone.
- **Must survive:** every template at its larger type. The invoice and CV still print on one page, because their print sizes are fixed in `pt`. Tables at 320 px.

---

## How the exemplars were checked

Each exemplar was rendered with `tools/design-preview.mjs` in the Acme fixture, in Bikeshed and Classic as built so far, and in two scratch stand-ins, a serif design and a large-type one (body 20 px), for the designs not yet written. In each, the check took screenshots light, dark and at 390 px. It printed to PDF on A4 and Letter and counted the pages. It measured horizontal overflow at 320 and 390 px, and listed any custom property the template uses that the design leaves undefined.

| Exemplar | Printed pages, A4 and Letter | 320 px | Undefined properties |
|---|---|---|---|
| Invoice | 1 and 1 | fits; items stack | none |
| Pitch deck | 12 and 12, one slide each | fits; three wide tables scroll inside their frames | none |
| Proposal | 4 and 4 | fits | none |
| Agent work report | 5 and 5 | fits; code blocks scroll inside their frames | none |
| Deck | 11 and 11, one slide each | fits | none |
| CV | 1 and 1, in every design | fits; columns stack | none |

The invoice's arithmetic, for the test that pins it:

| Line | Quantity | Unit price | Amount |
|---|--:|--:|--:|
| Brand discovery workshop | 1 | 1,200.00 | 1,200.00 |
| Logo and identity system | 1 | 4,800.00 | 4,800.00 |
| Menu design | 3 | 650.00 | 1,950.00 |
| Coffee bag labels | 6 | 275.00 | 1,650.00 |
| Website design | 32 | 125.00 | 4,000.00 |
| Copywriting | 12 | 95.00 | 1,140.00 |
| Printed menu cards (taxable) | 400 | 1.85 | 740.00 |
| Window and cup stickers (taxable) | 1,000 | 0.32 | 320.00 |
| Project management | 8 | 85.00 | 680.00 |
| **Subtotal** | | | **16,480.00** |
| State sales tax 6.50% on 1,060.00 | | | 68.90 |
| Local sales tax 1.50% on 1,060.00 | | | 15.90 |
| **Total** | | | **16,564.80** |
| Deposit received October 6 | | | −4,000.00 |
| **Amount due (USD)** | | | **12,564.80** |

The deposit is written with a true minus sign (U+2212). The header repeats the amount due as "$12,564.80".

## For the owner to decide

1. **The invoice example has a deposit line and two tax lines.** They show the shapes people need, and the `AGENTS.md` says to delete what does not apply. The alternative is a plainer example with one tax line and no deposit.
2. **The example's tax lines are labelled only "state" and "local".** The addresses are in Washington. The 6.50% state rate happens to be Washington's, but the 1.50% local rate is made up. Clearly fake addresses ("ST 00000") would stop anyone reading the rates as real, but they would look less real in the video.
3. **Every `AGENTS.md` starts with an SPDX comment**, because `check:headers` reads every `.md` under `content/`. It sits above the first part, so it is never copied into a new document's instructions.
