<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the incident's id, severity and duration; the logs, dashboards and channel history to build the timeline from; how impact can be counted; who responded; the actions already agreed, with owners and tickets; whether a summary will be shared with customers.
- **Never invent:** a time, a count, a cause, a cost, or a customer's words. Times come from logs, in UTC, with the source named; impact is counted from the data. A cause nobody has confirmed is written as suspected.
- **Blameless:** write about systems, conditions and decisions, never about a person. Responders appear by role in the timeline ("on-call engineer"), and no name ever appears among the causes.
- **Keep:** Summary; Impact (who, how many, how long, with sources); Timeline in UTC; How it was found; Causes; What went well; What went badly; Where we were lucky; Actions (action, owner, due, ticket, status); Customer summary, when one will be shared.
- **Write each part so:** the summary says what happened and what did not (data, money, lost work) in one paragraph; causes are numbered conditions; every action has an owner, a due date and a ticket; the customer summary is plain, gives times in their time zone too, and apologises once.
- **Replace every example detail:** Halcyra, its people, times, counts and tickets.
- **Offer next:** nothing, unless asked.

</making-a-document>

<working-on-the-document>

## What this is

A blameless review of one incident: what happened, its causes, and what is changing.

## Who reads it

The team, the people who run the systems involved, and customers when the summary is shared.

## Rules

- A timeline correction cites the log it comes from.
- Actions are updated with their status and the date they were done; never deleted.
- Names never appear among the causes.
- The customer summary changes only with the support lead's agreement once it has been sent.

## When you change it

Say which actions or times changed, and publish with a note ("REM-412 done; timeline 14:31 corrected from the channel log").

</working-on-the-document>
