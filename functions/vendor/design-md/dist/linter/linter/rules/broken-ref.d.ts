import type { DesignSystemState } from '../../model/spec.js';
import type { RuleDescriptor, RuleFinding } from './types.js';
/**
 * Broken/circular references, unknown component sub-tokens, and external @-references.
 */
export declare function brokenRef(state: DesignSystemState): RuleFinding[];
export declare const brokenRefRule: RuleDescriptor;
