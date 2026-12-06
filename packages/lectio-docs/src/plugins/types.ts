/** A value that survives JSON — what plugin options are limited to. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * A plugin, as declared in the docs config.
 *
 * The config is read in Node; rendering happens wherever the host renders,
 * often in a bundled browser app. Functions can't cross that line, so a plugin
 * is plain data: the fence languages it renders, and the module specifier of
 * its browser half. The host imports that module like any other, which also
 * lets its bundler split it out of pages that don't need it.
 *
 * Nothing here is tied to a framework. The browser half renders into a plain
 * element (see `@eventuras/lectio-docs/plugins/runtime`), and each host adapts
 * that to its own components.
 *
 * Built to grow by adding fields, each a kind of contribution, and fields
 * that aren't known yet are ignored rather than rejected. Fenced blocks are
 * the first kind; files a plugin needs served next to the pages (a firmware
 * image for an install button, say) or hooks that run in Node with the
 * config (where functions are fine, since they never leave Node) can follow
 * without breaking what exists. A plugin that changes what a page *is*, such
 * as MDX compiling pages to components, is a different kind again: it belongs
 * to the host's build, not to a fenced block.
 */
export interface LectioPlugin {
  /** Unique among the configured plugins, e.g. `'mermaid'`. */
  name: string;

  /**
   * Fenced code block languages this plugin renders: `['mermaid']` claims
   * every block fenced as mermaid. Matched case-insensitively. Two plugins
   * may not claim the same language. A {@link FenceSpec} instead of a plain
   * language says more about one of them.
   */
  fences?: Array<string | FenceSpec>;

  /** The browser half. Required when the plugin claims any fences. */
  client?: {
    /**
     * Module specifier the host imports, e.g.
     * `'@eventuras/lectio-plugin-mermaid/client'`. Its default export is a
     * `PluginClientFactory`, called once with `options`.
     */
    module: string;

    /**
     * Passed to the client factory. Copied from the config into generated
     * code, so it must survive JSON: strings, numbers, booleans, null, arrays
     * and plain objects. Properties set to `undefined` are dropped.
     */
    options?: object;
  };
}

/** A fence a plugin claims, with more said about it than its language. */
export interface FenceSpec {
  /** The fence language, e.g. `'fm1-installer'`. */
  language: string;

  /**
   * Plain text shown instead of the block's code until the plugin has drawn
   * it: in the prerendered page, without JavaScript, and when drawing fails.
   * For blocks whose source isn't written for readers, such as an installer's
   * settings. Without one, the block shows as code until then.
   */
  placeholder?: string;
}

/** A plugin after {@link resolvePlugins}: validated, normalized, serializable. */
export interface ResolvedPlugin {
  name: string;
  /** Lowercased, without duplicates. */
  fences: string[];
  /** Placeholder text by fence language, for the fences that have one. Omitted when none do. */
  placeholders?: { [language: string]: string };
  client?: {
    module: string;
    options: { [key: string]: JsonValue };
  };
}
