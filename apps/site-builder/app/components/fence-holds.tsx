import { useEffect, useSyncExternalStore } from 'react';
import { useBlocker } from 'react-router';

import { holdPage } from '@eventuras/lectio-docs/plugins/runtime';

/**
 * What plugins are holding the reader on the page for, such as a firmware
 * install — see `FenceContext.hold`. The browser covers closing and reloading
 * the tab (`holdPage`); this covers what only the app can: its own client-side
 * navigation, the sidebar and header links, which would otherwise unmount the
 * block mid-install.
 */
const holds = new Map<symbol, string>();
const listeners = new Set<() => void>();
let reasons: readonly string[] = [];

function changed(): void {
  reasons = [...holds.values()];
  for (const listener of listeners) listener();
}

/** The `hold` mountFence gives renderers: the page's hold, and the app's. */
export function holdFence(reason: string): () => void {
  const key = Symbol(reason);
  holds.set(key, reason);
  const letGoOfPage = holdPage(reason);
  changed();

  return () => {
    if (!holds.delete(key)) return;
    letGoOfPage();
    changed();
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const noHolds: readonly string[] = [];

/**
 * Asks before navigating away while a plugin holds the page, naming what it
 * is doing. Renders nothing; mount it once on the docs page.
 */
export function FenceHoldGuard() {
  const current = useSyncExternalStore(subscribe, () => reasons, () => noHolds);
  const blocker = useBlocker(current.length > 0);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    // Read the holds as they are now, not as of the last render: one may
    // have let go while the navigation waited, and then there is nothing to ask.
    const held = [...holds.values()];
    if (held.length === 0 || window.confirm(`${held.join('\n')}\n\nLeave this page anyway? That stops it.`)) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);

  return null;
}
