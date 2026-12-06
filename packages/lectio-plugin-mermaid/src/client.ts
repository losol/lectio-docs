import type { FenceRenderer, PluginClient } from '@eventuras/lectio-docs/plugins/runtime';

import type { MermaidOptions } from './options.js';

/**
 * The browser half: renders a mermaid fence into the element it is handed.
 * Imported by the host only when a page has a mermaid block, and Mermaid
 * itself (the heavy part) only when the first diagram renders.
 */

type Mermaid = (typeof import('mermaid'))['default'];

let loading: Promise<Mermaid> | undefined;
const loadMermaid = (): Promise<Mermaid> => (loading ??= import('mermaid').then((module) => module.default));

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

    const draw = async (): Promise<void> => {
      const ticket = ++latest;
      const mermaid = await loadMermaid();
      const theme = isDark() ? darkTheme : lightTheme;
      const id = `lectio-mermaid-${++renders}`;

      const { svg, bindFunctions } = await serially(async () => {
        mermaid.initialize({
          securityLevel: 'strict',
          // No "syntax error" diagram: the code block stays up instead.
          suppressErrorRendering: true,
          ...config,
          theme,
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
      target.innerHTML = svg;
      bindFunctions?.(target);
    };

    // The first draw's failure goes to the host, which keeps the code block.
    await draw();

    const stopWatching = watchColorScheme(() => {
      draw().catch((error: unknown) => console.error(error));
    });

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

/** Call `onChange` whenever the page switches between light and dark. */
function watchColorScheme(onChange: () => void): () => void {
  let dark = isDark();
  const check = () => {
    if (isDark() === dark) return;
    dark = !dark;
    onChange();
  };

  const observer = new MutationObserver(check);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  const media = matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', check);

  return () => {
    observer.disconnect();
    media.removeEventListener('change', check);
  };
}
