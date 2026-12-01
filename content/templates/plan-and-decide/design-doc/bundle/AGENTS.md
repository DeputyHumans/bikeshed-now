<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** what is being built and why now; the constraints (time, cost, people, systems that cannot change); the systems already in place and how they behave today, with numbers; who reviews and who decides; the alternatives already considered.
- **Never invent:** a benchmark, a measurement, an interface's behaviour, a library's or vendor's capability, or a reviewer's approval. Cite where each behaviour comes from (documentation and the date read, a test, a log); when you do not know, put it under Open questions.
- **Keep:** Summary; Context; Goals and non-goals; The design (components, data, interfaces, failure modes); Alternatives rejected; Security and privacy; Rollout and rollback; Testing; Open questions; Decision log. Headings stay, because comments anchor to them.
- **Write each part so:** non-goals are explicit; every failure mode says what we would see and what happens; every rejected alternative has its reason; rollout has a check before each step and a rollback anyone can perform; times are in UTC and units are stated.
- **Code:** fenced blocks with their language. Code compiles, or is labelled pseudocode. Diagrams are text in a `text` block, or inline SVG.
- **Replace every example detail:** Halcyra, its people, providers, numbers and tickets.
- **Offer next:** a decision record for each decision the review settles.

</making-a-document>

<working-on-the-document>

## What this is

A design for something that is hard to undo, written to be reviewed before it is built.

## Who reads it

Engineers reviewing the approach, and whoever builds, runs or supports it later.

## Rules

- A decision goes in the decision log with its date and who made it.
- An open question is closed only on the decider's comment.
- Code compiles or is labelled pseudocode; benchmarks and behaviours cite their source.
- Never paste a secret; name where it is kept.

## When you change it

Reply to the comment that prompted the change, add any decision to the log, and publish with a note ("Failover rule narrowed after review").

</working-on-the-document>
