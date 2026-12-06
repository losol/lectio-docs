import type { LectioPlugin } from '@eventuras/lectio-docs/plugins';

import type { MermaidOptions } from './options.js';

export type { MermaidOptions, MermaidTheme } from './options.js';

/**
 * The plugin as the docs config sees it. Spelled out rather than typed as
 * `LectioPlugin`, so the published types don't depend on the core being
 * installed where the config is.
 */
export interface MermaidPlugin {
  name: 'mermaid';
  fences: ['mermaid'];
  client: { module: '@eventuras/lectio-plugin-mermaid/client'; options: MermaidOptions };
}

/**
 * Render mermaid code blocks as diagrams:
 *
 * ```ts
 * // docs.config.ts
 * import mermaid from '@eventuras/lectio-plugin-mermaid';
 *
 * export default {
 *   // …
 *   plugins: [mermaid()],
 * };
 * ```
 *
 * This half only describes the plugin, and runs in Node with the config.
 * Mermaid itself is loaded in the browser, on the first page with a diagram.
 */
export default function mermaid(options: MermaidOptions = {}): MermaidPlugin {
  const plugin: MermaidPlugin = {
    name: 'mermaid',
    fences: ['mermaid'],
    client: { module: '@eventuras/lectio-plugin-mermaid/client', options },
  };
  return plugin satisfies LectioPlugin;
}
