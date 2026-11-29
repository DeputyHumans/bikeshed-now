<!-- SPDX-License-Identifier: Apache-2.0 -->

# Feature brief: a text when the delivery is ten minutes away

For Crumbline's product, design and engineering leads, deciding on Thursday, December 10, 2026 whether to build the smallest version below in January, and what research must come back first.

- **Written by:** Oluwaseun Bello, product lead
- **Decision on:** Thursday, December 10, 2026, at the product review
- **Status:** draft; the evidence in brackets is still being gathered
- **Research due:** Friday, December 4, 2026, from Ines Carvalho

## The problem

Bakeries use Crumbline to plan their morning delivery runs to cafés, between 5:00 and 8:00 AM. When a van runs late, the café cannot tell whether to wait, open without bread or call someone. So it calls the bakery, and the person who answers is usually packing the next van.

We believe the calls cost bakeries time at their busiest hour and cost cafés a slow first hour. The evidence, as it comes in:

- [How many "where is my delivery" calls three bakeries logged in October, from their phone logs]
- [How often a delivery arrived more than 15 minutes after its window, from October's route data for all bakeries]
- [What café owners do when a delivery is late, in their words, from the five interviews booked for November 30 to December 3]
- [Support requests asking for delivery updates this year, with a count and two quotes used with permission]

If the evidence shows late deliveries are rare, or that calls take little time, this brief stops here.

## Who it is for

| Who | What they need |
|---|---|
| **Café owners and managers**, receiving before opening | To know, without calling, whether the bread will be there before the doors open |
| **Bakery dispatchers**, sending out the vans | Fewer calls while they pack, and no new screen to watch |
| **Drivers** | Nothing new to do: they already mark each stop done in the app |

## What success looks like

| Measure | Today | Target | By |
|---|---|---|---|
| "Where is my delivery" calls at pilot bakeries | [October count, from the phone logs] | Half of today | March 31, 2027 |
| Cafés at pilot bakeries that turn the text on | None: it does not exist | 6 in 10 | March 31, 2027 |
| Texts that arrive after the van does | Not measured | Fewer than 1 in 20 | March 31, 2027 |

We will know from the bakeries' phone logs, from the setting each café chooses, and from the driver's "delivered" time against the text's sent time.

## The smallest version

One text message to one number per café, sent when the driver leaves the stop before it:

> Your delivery from Corbel Street Bakehouse is about 10 minutes away. Reply STOP to stop these texts.

- The café turns it on, and gives the number, in the order form it already uses.
- The ten minutes is the driving time already in the route plan, not a live estimate.
- If the van is more than 20 minutes behind the plan, the café gets a second text saying so, with the bakery's number.
- Three pilot bakeries in January, chosen by Ines Carvalho, before anyone else.

## What is out

- **A live map of the van.** It shows a driver's location to people outside the bakery; we would need the drivers' agreement first.
- **Email or app notifications.** Café staff at 6:00 AM read texts.
- **Changing the wording per bakery.** One message until the pilot says otherwise.
- **Replies from cafés** other than STOP. A reply would land with nobody.

## Risks

- **The estimate is wrong in bad weather or traffic.** A text that says ten minutes when it is forty is worse than no text. We measure late texts from the first week, and the second text covers big delays.
- **Texts cost money.** [The cost per text from our messaging provider, and what 40 cafés a morning would cost a month.] Who pays, the bakery or Crumbline, is an open question.
- **A wrong number gets texts at 5:00 AM.** The café confirms the number by replying YES before any delivery text is sent.

## Open questions

| Question | Who answers | By |
|---|---|---|
| Who pays for the texts: the bakery, or Crumbline within the plan? | Hamid Sultani, commercial | Dec 9 |
| Does the order form allow a mobile number today, or do we add a field? | Mei Tanaka, engineering | Dec 8 |
| Do we need anything from the cafés beyond the YES reply before texting them? | Ines Carvalho, with our adviser | Dec 9 |

## What we are asking for

A yes or no on December 10 to building the smallest version for three pilot bakeries in January, if the evidence above supports it. Design and engineering estimate it at [estimate from Mei Tanaka, in weeks, due December 8].
