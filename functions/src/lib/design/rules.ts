// SPDX-License-Identifier: Apache-2.0
// Bikeshed's three DESIGN.md rules, run in the library's own runner beside its defaults (SPEC §25).

import { externalFetches, looksLikeAddress } from "./fetches";
import { type ColorRole, type Contrast, deriveVocabulary, INSTALLED, resolved } from "./vocabulary";
import type { DesignSystemState, Finding, LintRule } from "./types";

export const EXTERNAL_URL = "bikeshed/external-url";
export const FONT_NOT_SHIPPED = "bikeshed/font-not-shipped";
export const VOCABULARY_CONTRAST = "bikeshed/vocabulary-contrast";

export interface RuleContext {
  /** The DESIGN.md as written, prose included. */
  source: string;
  /** The other text files read with it (VOICE.md, AGENTS.md, poster.html, fonts.css), by path. */
  texts: ReadonlyMap<string, string>;
  /** Font families the design ships, lower-cased. */
  shipped: ReadonlySet<string>;
  contrast: Contrast;
}

/**
 * A design spreads into everyone's documents, so it may load nothing from
 * another site, and a token is a value, never an address. This is an error:
 * the design cannot be applied until it is fixed.
 */
function externalUrl(ctx: RuleContext): LintRule {
  return (state: DesignSystemState) => {
    const findings: Finding[] = [];
    for (const [path, value] of state.symbolTable ?? []) {
      if (typeof value === "string" && looksLikeAddress(value)) {
        findings.push({ severity: "error", rule: EXTERNAL_URL, path, message: `'${path}' names an address. A token is a value, and a design loads nothing from another site.` });
      }
    }
    for (const [name, component] of state.components ?? []) {
      for (const [prop, value] of component.properties) {
        if (typeof value === "string" && looksLikeAddress(value)) {
          findings.push({ severity: "error", rule: EXTERNAL_URL, path: `components.${name}.${prop}`, message: `'components.${name}.${prop}' names an address. A design loads nothing from another site.` });
        }
      }
    }
    for (const [file, text] of [["DESIGN.md", ctx.source] as const, ...ctx.texts]) {
      for (const what of externalFetches(text)) {
        findings.push({
          severity: "error",
          rule: EXTERNAL_URL,
          path: file,
          message: `${file} has ${what} that loads from another site. A design spreads into other people's documents, so it carries everything it shows.`,
        });
      }
    }
    return findings;
  };
}

/** A family a reader may not have, named but not shipped, quietly becomes the fallback. */
function fontNotShipped(ctx: RuleContext): LintRule {
  return (state: DesignSystemState) => {
    const { families } = deriveVocabulary(state, ctx.contrast);
    return families
      .filter((f) => !INSTALLED.has(f.toLowerCase()) && !ctx.shipped.has(f.toLowerCase()))
      .map((f) => ({
        severity: "warning" as const,
        rule: FONT_NOT_SHIPPED,
        path: "typography",
        message: `The design names ${f} but ships no font file for it, so a reader who does not have ${f} installed sees the fallback. Add it under fonts/ with an @font-face rule in fonts.css, if its licence allows.`,
      }));
  };
}

const PAIRS: Array<[ColorRole, ColorRole, string]> = [
  ["on-surface", "surface", "text"],
  ["on-surface-variant", "surface", "secondary text"],
  ["primary", "surface", "links"],
  ["on-primary", "primary", "text on primary"],
  ["on-band", "band", "text on the brand band"],
  ["on-secondary", "secondary", "text on secondary"],
  ["error", "surface", "error text"],
  ["on-surface", "surface-variant", "text on the raised surface"],
  ["on-surface-variant", "surface-variant", "secondary text on the raised surface"],
  ["primary", "surface-variant", "links on the raised surface"],
];

/** Every pair a template draws text with, in both schemes, at the ratio body text needs. */
function vocabularyContrast(ctx: RuleContext): LintRule {
  return (state: DesignSystemState) => {
    const v = deriveVocabulary(state, ctx.contrast);
    const findings: Finding[] = [];
    const schemes = [["light", v.colors.light] as const, ...(v.colors.dark ? [["dark", v.colors.dark] as const] : [])];
    for (const [scheme, colors] of schemes) {
      for (const [ink, ground, use] of PAIRS) {
        const ratio = ctx.contrast(resolved(colors[ink]), resolved(colors[ground]));
        if (ratio < 4.5) {
          const own = (role: ColorRole) => (v.derived.includes(`color.${scheme}.${role}`) ? `${role} (derived)` : role);
          findings.push({
            severity: "warning",
            rule: VOCABULARY_CONTRAST,
            path: `colors${scheme === "dark" ? ".dark" : ""}.${ink}`,
            message: `${own(ink)} on ${own(ground)} is ${ratio.toFixed(2)}:1 in ${scheme}, below the 4.5:1 ${use} needs (WCAG AA).`,
          });
        }
      }
    }
    return findings;
  };
}

export function bikeshedRules(ctx: RuleContext): LintRule[] {
  return [externalUrl(ctx), fontNotShipped(ctx), vocabularyContrast(ctx)];
}

