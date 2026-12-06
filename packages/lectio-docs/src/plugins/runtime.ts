/**
 * The browser half of the plugin contract, with no framework in it.
 *
 * A plugin's client module renders a fenced block into a plain element it is
 * handed. Each host adapts that to its own components: give a fence an element
 * the framework leaves alone, call {@link mountFence} when it appears and the
 * returned dispose when it goes. Nothing here touches the DOM at import time,
 * so it is safe to import during a server render.
 */

/** Undoes what a renderer did, e.g. removes listeners or observers. */
export type Cleanup = () => void;

/**
 * What a renderer is told about the block besides its source. An object so it
 * can grow without breaking renderers, e.g. with the info string after the
 * language once the markdown renderer passes it on.
 */
export interface FenceContext {
  /** The fence's language, lowercased: `'mermaid'`. */
  language: string;

  /**
   * Keep the reader on the page while something must not be interrupted —
   * a firmware install, say — and get back the function that lets go. Until
   * then the browser asks before the tab closes or reloads, and a host that
   * routes in the page asks before navigating. Call it with what is going on,
   * which the host may show: `'Installing firmware'`.
   *
   * Every hold is let go when the block is disposed of, so a renderer's
   * cleanup need not.
   */
  hold(reason: string): () => void;
}

/**
 * Renders one fenced block into `target`, which the renderer owns until its
 * cleanup runs. `source` is the code inside the fence.
 */
export type FenceRenderer = (
  target: HTMLElement,
  source: string,
  context: FenceContext,
) => void | Cleanup | Promise<void | Cleanup>;

/** What a plugin's client module produces. */
export interface PluginClient {
  /** A renderer per fence language the plugin claims. */
  fences?: Record<string, FenceRenderer>;
}

/**
 * The default export of a plugin's client module. Called once, with the
 * options from the docs config, the first time one of its fences renders, so
 * heavy setup can wait until then.
 */
export type PluginClientFactory<Options = Record<string, unknown>> = (
  options: Options,
) => PluginClient | Promise<PluginClient>;

/** One plugin, as `createPluginRuntime` takes it. `generatePluginModule` writes these. */
export interface PluginRuntimeEntry {
  name: string;
  fences?: readonly string[];
  /** Placeholder text by fence language, for fences that show one instead of their code. */
  placeholders?: Readonly<Record<string, string>>;
  options?: unknown;
  /**
   * Imports the client module: `() => import('…/client')`. Typed with `any`
   * options so a client typed with its own options still fits.
   */
  load?: () => Promise<{ default: PluginClientFactory<any> }>;
}

export interface PluginRuntime {
  /** Every fence language some plugin claims, lowercased. */
  readonly fences: readonly string[];

  /**
   * Whether a plugin renders this fence language. Synchronous and loads
   * nothing, so a server render can use it to choose what to output.
   */
  hasFence(language: string): boolean;

  /**
   * The text a block of this language shows until its plugin has drawn it,
   * instead of its code — or `undefined` to show the code. Synchronous, for
   * the same reason as `hasFence`.
   */
  placeholderFor(language: string): string | undefined;

  /**
   * The renderer for a fence language, loading its plugin's client module on
   * first use. Resolves to `undefined` when no plugin claims the language.
   */
  loadFence(language: string): Promise<FenceRenderer | undefined>;
}

export function createPluginRuntime(entries: readonly PluginRuntimeEntry[]): PluginRuntime {
  const owners = new Map<string, PluginRuntimeEntry>();
  const placeholders = new Map<string, string>();
  for (const entry of entries) {
    for (const [language, text] of Object.entries(entry.placeholders ?? {})) {
      placeholders.set(language.toLowerCase(), text);
    }
    for (const fence of entry.fences ?? []) {
      const language = fence.toLowerCase();
      const owner = owners.get(language);
      if (owner) {
        throw new Error(`The "${language}" fence is claimed by both "${owner.name}" and "${entry.name}"`);
      }
      owners.set(language, entry);
    }
  }

  const clients = new Map<PluginRuntimeEntry, Promise<PluginClient>>();
  const clientOf = (entry: PluginRuntimeEntry): Promise<PluginClient> => {
    let client = clients.get(entry);
    if (!client) {
      const { load } = entry;
      if (!load) {
        return Promise.reject(new Error(`Plugin "${entry.name}" claims fences but has no client module`));
      }
      client = load().then((module) => module.default(entry.options ?? {}));
      clients.set(entry, client);
      // Forget a failed load (a network blip, say) so the next fence retries.
      client.catch(() => clients.delete(entry));
    }
    return client;
  };

  return {
    fences: [...owners.keys()],

    hasFence: (language) => owners.has(language.toLowerCase()),

    placeholderFor: (language) => placeholders.get(language.toLowerCase()),

    async loadFence(language) {
      const key = language.toLowerCase();
      const entry = owners.get(key);
      if (!entry) return undefined;

      const client = await clientOf(entry);
      const renderer = Object.entries(client.fences ?? {}).find(([name]) => name.toLowerCase() === key)?.[1];
      if (!renderer) {
        throw new Error(`Plugin "${entry.name}" claims the "${key}" fence, but its client has no renderer for it`);
      }
      return renderer;
    },
  };
}

export interface MountFenceOptions {
  language: string;
  /** The code inside the fence. */
  source: string;
  /** Called once the plugin has rendered, e.g. to hide a fallback. */
  onRendered?: () => void;
  /**
   * Called when loading or rendering fails. Keep showing the fallback.
   * Defaults to `console.error`.
   */
  onError?: (error: unknown) => void;
  /**
   * How the host keeps the reader on the page for {@link FenceContext.hold}.
   * Defaults to {@link holdPage}, which covers closing and reloading the tab.
   * A host that routes in the page wraps it to block its own navigation too.
   */
  hold?: (reason: string) => () => void;
}

/**
 * Ask before the tab closes or reloads, until the returned function is
 * called. The browser shows its own wording; `reason` is for hosts that wrap
 * this with a prompt of their own.
 */
export function holdPage(reason: string): () => void {
  void reason;
  const ask = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    // Older browsers ask only when this is set.
    event.returnValue = true;
  };
  window.addEventListener('beforeunload', ask);
  return () => window.removeEventListener('beforeunload', ask);
}

/**
 * Render a fenced block into `target` with the plugin that claims its
 * language, and return a function that disposes of it.
 *
 * Call the dispose function when the block goes away. It is safe to call
 * before rendering has finished: a load that resolves afterwards renders
 * nothing, and a render that finishes afterwards is cleaned up at once. That
 * race is the part every framework adapter would otherwise get wrong on its
 * own. Does nothing when no plugin claims the language.
 *
 * Give each mount an element of its own, and detach it on dispose. A renderer
 * may still write to its element after dispose is called, until its render
 * ends, and that must not land in the element a newer mount draws into.
 */
export function mountFence(runtime: PluginRuntime, target: HTMLElement, options: MountFenceOptions): () => void {
  const {
    language,
    source,
    onRendered,
    onError = (error: unknown) => console.error(error),
    hold: hostHold = holdPage,
  } = options;
  let disposed = false;
  let cleanup: Cleanup | undefined;

  // Holds still in place, so disposing of the block lets go of them all.
  const holds = new Set<() => void>();
  const hold = (reason: string): (() => void) => {
    if (disposed) return () => {};
    const letGo = hostHold(reason);
    const release = () => {
      if (holds.delete(release)) letGo();
    };
    holds.add(release);
    return release;
  };

  void (async () => {
    try {
      const render = await runtime.loadFence(language);
      if (disposed || !render) return;

      const result = await render(target, source, { language: language.toLowerCase(), hold });
      if (disposed) {
        if (typeof result === 'function') result();
        return;
      }
      if (typeof result === 'function') cleanup = result;
      onRendered?.();
    } catch (error) {
      if (!disposed) onError(error);
    }
  })();

  return () => {
    disposed = true;
    cleanup?.();
    cleanup = undefined;
    for (const release of [...holds]) release();
  };
}
