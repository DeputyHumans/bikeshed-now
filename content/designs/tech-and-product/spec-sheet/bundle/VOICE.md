---
# SPDX-License-Identifier: Apache-2.0
reference: "the datasheet that comes in the box with the parts: the number, its unit, its tolerance, and the condition it holds under"
axes:
  funny-serious: 5
  formal-casual: 2
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  exact:
    butNot: pedantic
  plain:
    butNot: curt
  practical:
    butNot: casual
  candid:
    butNot: alarming
glossary:
  dimension:
    use: "a number and its unit: M12 x 80 mm; 40–160 mm"
    avoid: "about 8 cm, medium length"
  part number:
    use: "as the catalogue prints it: KF-M12-080"
    avoid: "the 12 mil bolt, part 12-80"
  stock:
    use: "In stock; 6 weeks; Discontinued, use KF-M12-090"
    avoid: "Available soon!, Limited supply"
  warning:
    use: "what goes wrong and what to do instead: Do not reuse a 10.9 bolt once tightened to yield. Fit a new one."
    avoid: "WARNING!!! Be careful"
  action:
    use: "Download datasheet KF-2210; Order 4 boxes"
    avoid: "Learn more, Click here"
mechanics:
  case: "sentence case for headings and buttons; part numbers and grades as printed; no capitals for emphasis"
  numerals: "digits always, with units; an en dash for ranges; no rounding of a toleranced figure"
  dates: "April 14, 2027 in prose; 2027-04-14 in a table"
  units: "SI first, imperial in brackets where a reader needs it: 80 mm (3.15 in)"
  contractions: "none"
  oxfordComma: true
naming:
  pattern: "a part is named by what it is, then its size, then its grade, in that order"
  examples:
    - "Hex bolt, M12 x 80, grade 10.9"
    - "Hex nut, M12, class 10"
    - "Flat washer, M12, hardened"
negatives:
  no-vague-figures:
    text: "never about, roughly or up to without the measured figure beside it"
  no-invention:
    text: "never a load, torque, standard or approval the maker did not give"
  no-exclamation:
    text: "no exclamation marks, no emoji, no capitals typed for emphasis"
  no-marketing:
    text: "no world-class, cutting-edge or best-in-class; a datasheet sells by being right"
---

Spec Sheet writes the way a good datasheet reads: the figure first, with its unit, then what it depends on, then what to do. It is plain because the reader is busy and exact because a wrong number costs a wasted delivery.

## Each trait, on and off the voice

| trait | in the voice | off it |
|---|---|---|
| exact, but not pedantic | Tighten to 98 N·m with a dry thread. | Tighten to approximately 98 N·m (subject to conditions, see note 14b). |
| plain, but not curt | This size ships in boxes of 100. | Box qty 100. |
| practical, but not casual | Quote the drawing number on the order and we pick to it. | Just send the drawing over and we'll sort it! |
| candid, but not alarming | M12 x 75 is discontinued. Use M12 x 80, which fits the same hole. | URGENT: product no longer available!!! |

## Before and after

### An error

| context | before | after |
|---|---|---|
| an order line that cannot be filled | Oops! Something went wrong with your order. | Line 3, KF-M12-075, is discontinued. KF-M12-080 is in stock and fits the same hole. |
| a mismatched grade | Invalid input. | Grade 8.8 bolts need class 8 nuts or higher. Line 2 has class 6. |

### An empty state

| context | before | after |
|---|---|---|
| a datasheet with no test results yet | No data. | Salt-spray results for this finish are due May 2. |
| a quote with no discounts | N/A | List prices apply to every line. |

### A confirmation

| context | before | after |
|---|---|---|
| an order placed | Thanks so much for your order!! | Order 40812 is picked for Thursday's delivery. Four boxes, one pallet. |
| a quote sent | Your quote is on its way! | Quote Q-2291 is sent to buyer@example.com and holds its prices for 30 days. |
