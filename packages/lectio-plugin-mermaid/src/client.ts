import type { FenceRenderer, PluginClient } from '@eventuras/lectio-docs/plugins/runtime';

import type { MermaidOptions } from './options.js';

/**
 * The browser half: renders a mermaid fence into the element it is handed.
 * Imported by the host only when a page has a mermaid block, and Mermaid
 * itself (the heavy part) only when the first diagram renders.
 */

type Mermaid = (typeof import('mermaid'))['default'];

let loading: Promise<Mermaid> | undefined;
const loadMermaid = (): Promise<Mermaid> =>
  (loading ??= import('mermaid').then(
    (module) => module.default,
    (error: unknown) => {
      // Forget a failed import (a network blip, say) so the next diagram retries.
      loading = undefined;
      throw error;
    },
  ));

// mermaid.initialize is global, so a render sets its theme and finishes
// before the next one starts — otherwise two blocks rendering at once, or a
// re-render after a theme switch, could pick up each other's settings.
let queue: Promise<unknown> = Promise.resolve();
function serially<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

let renders = 0;

/** Spelled out rather than typed with the core's types, for the same reason as `MermaidPlugin`. */
export interface MermaidClient {
  fences: {
    mermaid: (target: HTMLElement, source: string) => Promise<() => void>;
  };
}

export default function mermaidClient(options: MermaidOptions = {}): MermaidClient {
  const { lightTheme = 'default', darkTheme = 'dark', config = {} } = options;

  const render = async (target: HTMLElement, source: string): Promise<() => void> => {
    // Each draw bumps this, so a slow draw can't overwrite a newer one, and
    // nothing draws once the block has been disposed of.
    let latest = 0;
    // The scheme the newest draw is for, so a page change that doesn't switch
    // it (another class, say) doesn't redraw.
    let wanted: boolean | undefined;

    const draw = async (): Promise<void> => {
      const ticket = ++latest;
      const mermaid = await loadMermaid();

      for (;;) {
        const dark = (wanted = isDark());
        const id = `lectio-mermaid-${++renders}`;

        const { svg, bindFunctions } = await serially(async () => {
          mermaid.initialize({
            securityLevel: 'strict',
            // No "syntax error" diagram: the code block stays up instead.
            suppressErrorRendering: true,
            ...config,
            theme: dark ? darkTheme : lightTheme,
            startOnLoad: false,
          });
          try {
            return await mermaid.render(id, source);
          } finally {
            // Mermaid measures in a scratch element in <body>. It removes it
            // itself on success, not always on failure.
            document.getElementById(`d${id}`)?.remove();
          }
        });

        if (ticket !== latest) return;
        // The page switched while this drew: draw again rather than show the
        // other scheme's colours.
        if (isDark() !== dark) continue;
        target.innerHTML = svg;
        bindFunctions?.(target);
        return;
      }
    };

    // The first draw's failure goes to the host, which keeps the code block.
    await draw();

    const redraw = () => {
      if (isDark() === wanted) return;
      draw().catch((error: unknown) => console.error(error));
    };
    const stopWatching = watchColorScheme(redraw);
    // In case the page switched between the first draw and the watching.
    redraw();

    return () => {
      latest++;
      stopWatching();
      target.innerHTML = '';
    };
  };

  const client = { fences: { mermaid: render } };
  return client satisfies PluginClient & { fences: Record<string, FenceRenderer> };
}

/**
 * Whether the page is dark: a `data-theme` of `dark` or `light` on <html>
 * (what Lectio's site and many others set), else a `dark` class, else the
 * system preference.
 */
function isDark(): boolean {
  const root = document.documentElement;
  const theme = root.getAttribute('data-theme');
  if (theme === 'dark' || theme === 'light') return theme === 'dark';
  if (root.classList.contains('dark')) return true;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Call `onChange` whenever the page might have switched between light and
 * dark: `data-theme` or `class` on <html> changed, or the system setting did.
 */
function watchColorScheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  const media = matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onChange);

  return () => {
    observer.disconnect();
    media.removeEventListener('change', onChange);
  };
}
