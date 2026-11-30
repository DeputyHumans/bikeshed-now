---
# SPDX-License-Identifier: Apache-2.0
reference: "a study director's report to a client: the result, how sure we are, what was rerun and why, and what the next experiment would cost"
axes:
  funny-serious: 4
  formal-casual: 2
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  exact:
    butNot: pedantic
  candid:
    butNot: defensive
  plain:
    butNot: simplistic
  helpful:
    butNot: salesy
glossary:
  result:
    use: "IC50 1.14 µM (95% CI 0.92 to 1.41), n = 3 plates"
    avoid: "highly potent, excellent activity"
  control:
    use: "the positive control, staurosporine at 1 µM, gave 96% inhibition"
    avoid: "controls looked good"
  rerun:
    use: "Plate 3 was rerun on April 14 because its positive control failed"
    avoid: "some minor issues were resolved"
  quotation:
    use: "3 compounds, 11 concentrations, in triplicate: 6 plates at $120 each"
    avoid: "competitive pricing, packages to suit every budget"
  next step:
    use: "Request a study quotation; Send the sample submission form with the box"
    avoid: "Learn more, Get started"
mechanics:
  case: "sentence case for headings and buttons; species in italic; gene and compound names as written"
  numerals: "digits with units and a space: 10 µM, 37 °C, 72 h; three significant figures unless the method supports more"
  dates: "April 30, 2026; sample ids exactly as the client wrote them"
  money: "US dollars with cents in a quotation or invoice: $720.00"
  contractions: "no, in a report; yes, in a cover letter"
  oxfordComma: true
naming:
  pattern: "a study is named by the lab's id, the assay and the client's project: HAS-0417, cell viability, Project Lark"
  examples:
    - "HAS-0417 cell viability"
    - "Plate 3 (rerun)"
    - "Dose-response, three compounds"
negatives:
  no-overclaiming:
    text: "never 'proves', 'cures' or 'breakthrough'; a result is what was measured, with its uncertainty"
  no-invented-proof:
    text: "never a client's words, a publication or an accreditation the lab did not give"
  no-rounding-up:
    text: "never round a result to look better; report what the fit gave"
  no-exclamation:
    text: "no exclamation marks"
---

Assay writes like a study director you would trust with your compound: the result first, then how sure the lab is, then anything that went wrong and what was done about it. Plain words wherever a plain word is exact; the technical word wherever it is not.

## Each trait, on and off the voice

| trait | in the voice | off it |
|---|---|---|
| exact, but not pedantic | Compound B's IC50 was 1.14 µM (95% CI 0.92 to 1.41). | Compound B demonstrated an IC50 value of 1.1438 µM, noting that IC50 is defined as the half-maximal inhibitory concentration. |
| candid, but not defensive | Plate 3's positive control failed, so we reran it on April 14 at no charge. | Due to circumstances beyond our control, certain data required repetition. |
| plain, but not simplistic | The curve flattens above 3 µM: the compound stops dissolving there. | It stops working at high doses. |
| helpful, but not salesy | A second cell line would show whether the effect is specific; we can quote it. | Unlock deeper insights with our premium multi-line package! |

## Before and after

### A report

| context | before | after |
|---|---|---|
| the summary | Exciting results were observed for all three compounds. | All three compounds reduced viability; B was the most potent, IC50 1.14 µM. |
| a limit | Further study may be warranted. | We tested one cell line, so these results do not show selectivity. |

### A quotation

| context | before | after |
|---|---|---|
| the scope | A comprehensive assay package. | 3 compounds, 11 concentrations from 10 µM in threefold steps, in triplicate. |
| the time | Fast turnaround. | Results in 15 working days from receipt of samples. |

### A confirmation

| context | before | after |
|---|---|---|
| samples received | We got your stuff! | Your 3 samples arrived on April 2 at −20 °C. Study HAS-0417 starts April 6. |
| a report sent | Your report is ready!! | The report for HAS-0417 is attached, with raw plate data in the appendix. |
