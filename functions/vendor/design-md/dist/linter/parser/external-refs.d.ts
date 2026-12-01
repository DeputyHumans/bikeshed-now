import type { Root } from 'mdast';
export interface ExternalReference {
    raw: string;
    path: string;
    fragment?: string | undefined;
    section?: string | undefined;
    line?: number | undefined;
}
export declare function extractNodeText(node: unknown): string;
/**
 * Parse an inline code span value into an external `@<path>[#<fragment>]` reference.
 * Returns null if the string is not a syntactic external file reference.
 */
export declare function parseExternalReference(inlineCodeValue: string): {
    raw: string;
    path: string;
    fragment?: string;
} | null;
export declare function extractExternalReferencesFromAst(ast: Root): ExternalReference[];
export declare function extractExternalReferencesFromMarkdown(content: string): ExternalReference[];
export declare function extractMarkdownAnchors(content: string): Set<string>;
export declare function extractHtmlAnchors(content: string): Set<string>;
