---
version: alpha
name: Acme
description: Calm, exact and warm. For invoices, proposals and the documents a client reads.
colors:
  primary: "#1A4D8F"
  on-primary: "#FFFFFF"
  secondary: "#E4572E"
  surface: "#FFFFFF"
  on-surface: "#17202B"
  outline: "#C9D1DB"
  dark:
    primary: "#9DC1FF"
    on-primary: "#0B2547"
    surface: "#10161E"
    on-surface: "#E7ECF2"
typography:
  headline-lg:
    fontFamily: Acme Sans
    fontSize: 32px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.02em
  body-md:
    fontFamily: Acme Sans, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: '"tnum" 1'
  label-md:
    fontFamily: Acme Sans
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: 4px
  md: 6px
spacing:
  md: 16px
motion:
  quick:
    duration: 120ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
  link:
    textColor: "{colors.primary}"
  accent-rule:
    backgroundColor: "{colors.secondary}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
  divider:
    backgroundColor: "{colors.outline}"
---

## Overview

Acme writes like a careful accountant who likes people. See `@components/button.html`.

## Colors

Primary is a deep, trustworthy blue; secondary is reserved for one accent per page.

## Typography

One family, Acme Sans, with tabular figures so amounts line up.
