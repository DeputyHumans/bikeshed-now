// SPDX-License-Identifier: Apache-2.0
// The part of @google/design.md's model Bikeshed reads, declared here (SPEC §25).

/**
 * These mirror the library's own declarations at the vendored commit, cut to
 * what Bikeshed reads. They are declared here rather than imported because the
 * functions resolve modules the CommonJS way, which cannot see the package's
 * `./linter` export, and because a library update should fail the tests that
 * read these fields, not the type check of every file that names one.
 */

export type Severity = "error" | "warning" | "info";

export interface Finding {
  severity: Severity;
  path?: string;
  message: string;
  rule?: string;
}

export interface ResolvedColor {
  type: "color";
  hex: string;
  r: number;
  g: number;
  b: number;
  a?: number;
  luminance: number;
}

export interface ResolvedDimension {
  type: "dimension";
  value: number;
  unit: string;
}

export interface ResolvedTypography {
  type: "typography";
  fontFamily?: string;
  fontSize?: ResolvedDimension;
  fontWeight?: number;
  lineHeight?: ResolvedDimension;
  letterSpacing?: ResolvedDimension;
  fontFeature?: string;
  fontVariation?: string;
}

export interface ResolvedMotion {
  type: "motion";
  duration?: string;
  delay?: string;
  timingFunction?: string;
}

export type ResolvedValue = ResolvedColor | ResolvedDimension | ResolvedTypography | ResolvedMotion | string | number | boolean;

export interface ComponentDef {
  properties: Map<string, ResolvedValue>;
  unresolvedRefs: string[];
}

export interface ExternalReference {
  raw: string;
  path: string;
  fragment?: string;
  section?: string;
  line?: number;
}

export interface DesignSystemState {
  name?: string;
  description?: string;
  omitted?: Array<{ section: string; reason?: string }>;
  colors: Map<string, ResolvedColor>;
  typography: Map<string, ResolvedTypography>;
  rounded: Map<string, ResolvedDimension>;
  spacing: Map<string, ResolvedDimension>;
  motion?: Map<string, ResolvedMotion>;
  components: Map<string, ComponentDef>;
  symbolTable: Map<string, ResolvedValue>;
  sections?: string[];
  unknownKeys?: string[];
  unknownKeyValues?: Record<string, unknown>;
  externalReferences?: ExternalReference[];
  baseDir?: string;
  filePath?: string;
}

export type LintRule = (state: DesignSystemState) => Finding[];

export interface LintReport {
  designSystem: DesignSystemState;
  findings: Finding[];
  summary: { errors: number; warnings: number; infos: number };
  sections: string[];
  documentSections: Array<{ heading: string; content: string }>;
}

type Emitted<T> = { success: true; data: T } | { success: false; error: unknown };

export interface DesignLib {
  lint(content: string, options?: { rules?: LintRule[]; filePath?: string; baseDir?: string }): LintReport;
  DEFAULT_RULES: LintRule[];
  contrastRatio(a: ResolvedColor, b: ResolvedColor): number;
  CssVarsEmitterHandler: new () => { execute(state: DesignSystemState): Emitted<{ declarations: Array<{ name: string; value: string }> }> };
  DtcgEmitterHandler: new () => { execute(state: DesignSystemState): Emitted<unknown> };
  TailwindV4EmitterHandler: new () => { execute(state: DesignSystemState): Emitted<unknown> };
  TailwindEmitterHandler: new () => { execute(state: DesignSystemState): Emitted<unknown> };
  serializeTailwindV4(data: unknown): string;
  serializeCssVars(declarations: Array<{ name: string; value: string }>, options?: { prefix?: string }): string;
  fixSectionOrder(input: { content: string; sections: Array<{ heading: string; content: string }> }):
    | { success: true; fixedContent: string; details?: { beforeOrder: string[]; afterOrder: string[] } }
    | { success: false; error: string };
}
