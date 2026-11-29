---
version: alpha
name: Nimbus
description: Bright and exact. Aurora gradients, frosted cards and one glowing figure per page.
colors:
  primary: "#3B2FC9"
  on-primary: "#FFFFFF"
  secondary: "#0E7C86"
  on-secondary: "#FFFFFF"
  tertiary: "#B4237A"
  surface: "#FBFBFE"
  on-surface: "#16152B"
  surface-variant: "#EEEDF8"
  on-surface-variant: "#4C4A66"
  outline: "#CFCDE3"
  dark:
    primary: "#A9A2FF"
    on-primary: "#14113D"
    secondary: "#6FD3DC"
    on-secondary: "#062A2E"
    surface: "#0D0C1D"
    on-surface: "#ECEBFA"
    surface-variant: "#1A1932"
    on-surface-variant: "#B9B7D6"
    outline: "#34325A"
typography:
  display-lg:
    fontFamily: Georgia, serif
    fontSize: 3.5rem
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Georgia, serif
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
  body-md:
    fontFamily: Helvetica Neue, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
  label-md:
    fontFamily: Helvetica Neue, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: 6px
  md: 12px
  lg: 20px
spacing:
  md: 16px
motion:
  state-change:
    duration: 100ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 200ms
    timingFunction: ease-in
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
---

## Overview

Nimbus is a test design: an aurora behind the title, frosted glass in front of it, and a glow on the one number a reader should remember.

## Colors

Indigo for the brand, teal for the second voice and magenta for a rare third.

## Typography

A serif for headings, set large, and a neutral sans for reading.
