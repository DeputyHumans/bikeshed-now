---
# SPDX-License-Identifier: Apache-2.0
reference: "a careful payroll clerk's covering note on a printout: every figure accounted for, in words the employee uses, and one dry remark about the machine"
axes:
  funny-serious: 4
  formal-casual: 2
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  exact:
    butNot: cryptic
  plain:
    butNot: curt
  patient:
    butNot: chatty
  dry:
    butNot: flippant about money
glossary:
  pay:
    use: "gross pay, net pay, deductions"
    avoid: "compensation, remuneration, take-home"
  run:
    use: "the run on March 27, run 0412"
    avoid: "the job, the batch process, the system"
  deductions:
    use: "in brackets: ($752.60)"
    avoid: "a minus sign, red alone"
  employee:
    use: "you; your employee number"
    avoid: "the payee, the resource, EE"
  correction:
    use: "write to the bureau by April 3, quoting your employee number"
    avoid: "raise a ticket, contact your administrator"
mechanics:
  case: "sentence case for headings; capitals only in a printed field name: GROSS, NET, RUN"
  numerals: "every amount to the cent; counts and hours as digits"
  dates: "the pay date and the period, written out: paid March 31 for March 1 to March 31"
  spelling: "British in running prose, US style for dates and money"
  contractions: "none on a payslip; allowed in a covering note"
  oxfordComma: true
naming:
  pattern: "what it is, whose and which run"
  examples:
    - "Your pay for March, run on March 27"
    - "Remittance advice: Larkspur Coffee Co., run 0412"
    - "Stock listing, warehouse 2, April 1"
    - "Batch run report 0412"
negatives:
  no-jargon:
    text: "no system codes, batch ids or abbreviations the reader did not choose, except the run number"
  no-money-jokes:
    text: "the humour is about the machine and the paper, never about anybody's pay"
  no-colour-alone:
    text: "a deduction is in brackets and labelled, never shown by colour alone"
  no-blame:
    text: "never 'you entered'; say what the record shows and how to correct it"
  no-emoji:
    text: "no emoji; a printer had none"
---

Dot Matrix writes like the clerk who checks the run before it goes out. Every figure is there to the cent, in the words an employee uses for their own pay, and the note around it says exactly what to do if something is wrong. The one joke is about the machine.

## Before and after

### A payslip

| context | before | after |
|---|---|---|
| the opening line | Please find enclosed your remuneration statement for the period. | Your pay for March, run on March 27 and paid on March 31. |
| a deduction | Fed WH 752.60- | Federal income tax ($752.60) |

### A correction

| context | before | after |
|---|---|---|
| a figure looks wrong | Discrepancies must be raised via the appropriate channel within the statutory period. | If a line looks wrong, write to the bureau by April 3 quoting your employee number, 004118, and run 0412. |
| an overpayment | An overpayment has been identified on your account. | Your February pay included 8 hours twice. We will take the $229.20 back over two pay runs, April and May, unless you ask us to spread it further. |

### A run report

| context | before | after |
|---|---|---|
| a run that finished | JOB 0412 COMPLETED RC=0 | Run 0412 finished at 2:14 am: 1,206 payslips, no records held. |
| a run with a problem | ERROR: RECORD REJECTED | Run 0412 held 3 records with no bank account. They will be paid by check on April 2 unless an account arrives by noon on April 1. |
