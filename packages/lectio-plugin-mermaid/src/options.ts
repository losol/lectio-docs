/** Mermaid's built-in themes. */
export type MermaidTheme = 'default' | 'neutral' | 'dark' | 'forest' | 'base' | 'null';

/**
 * Options for the Mermaid plugin. They travel from the docs config into
 * generated code, so they must be JSON: no functions.
 */
export interface MermaidOptions {
  /** Theme while the page is light. @default 'default' */
  lightTheme?: MermaidTheme;

  /** Theme while the page is dark. @default 'dark' */
  darkTheme?: MermaidTheme;

  /**
   * Anything else for `mermaid.initialize`, e.g. `{ flowchart: { curve: 'basis' } }`.
   * `securityLevel` defaults to `'strict'`; the theme comes from the two
   * options above and `startOnLoad` is always off.
   */
  config?: Record<string, unknown>;
}
