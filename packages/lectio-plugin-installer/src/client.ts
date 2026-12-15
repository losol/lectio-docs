import type { FenceRenderer, PluginClient } from '@eventuras/lectio-docs/plugins/runtime';

import type { DeviceConnection, InstallerDevice } from './device.js';
import { download, normalizeSha256, sha256 } from './firmware.js';
import type { InstallerClientOptions } from './options.js';
import { fill, TEXTS, type InstallerLanguage, type InstallerTexts } from './texts.js';

export type { DeviceConnection, InstallerDevice, InstallJob } from './device.js';
export type { InstallerClientOptions } from './options.js';
export type { InstallerLanguage, InstallerTexts } from './texts.js';

/**
 * The browser half. A device's module wraps its own protocol code in a
 * device and default-exports this:
 *
 * ```js
 * import { installerClient } from '@eventuras/lectio-plugin-installer/client';
 *
 * export default installerClient({
 *   name: 'FM-1',
 *   supported: () => 'requestMIDIAccess' in navigator || 'Installing needs Web MIDI: use Chrome or Edge.',
 *   async connect() { … return { label, install, close }; },
 * });
 * ```
 *
 * Everything else is the installer's: checking the browser, downloading the
 * firmware and checking its SHA-256 before anything is sent, the steps and
 * their texts, and keeping the reader on the page while it installs.
 */
export function installerClient(device: InstallerDevice): InstallerClientFactory {
  if (!device || typeof device.name !== 'string' || typeof device.connect !== 'function') {
    throw new Error('installerClient needs a device with a `name` and a `connect` function.');
  }

  return (options) => {
    const render = ((target, source, context) =>
      mountInstaller(device, options, target, source, context.hold)) satisfies FenceRenderer;
    const client = { fences: { [options.fence]: render } };
    return client satisfies PluginClient;
  };
}

/**
 * What `installerClient` returns, as Lectio calls it. Spelled out rather than
 * typed with the core's types, so the published types don't depend on it.
 */
export type InstallerClientFactory = (options: InstallerClientOptions) => {
  fences: Record<
    string,
    (target: HTMLElement, source: string, context: { language: string; hold(reason: string): () => void }) => () => void
  >;
};

/** The block's lines, `key: value`, keys in lower case. Blank lines and `#` comments are skipped. */
export function parseSettings(source: string): Record<string, string> {
  const settings: Record<string, string> = {};
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!match) throw new Error(`Installer block: expected "key: value", got "${line}".`);
    settings[match[1]!.toLowerCase()] = match[2]!.trim();
  }
  return settings;
}

function mountInstaller(
  device: InstallerDevice,
  options: InstallerClientOptions,
  target: HTMLElement,
  source: string,
  hold: (reason: string) => () => void,
): () => void {
  // Mistakes in the block are the author's: throwing leaves the placeholder
  // up and puts the message in the console, rather than offering an install
  // that can't be checked.
  const settings = parseSettings(source);
  const firmware = settings['firmware'];
  if (!firmware) throw new Error(`Installer block for ${device.name}: no "firmware:" line saying which file to install.`);
  const given = settings['sha256'] ?? options.checksums?.[firmware];
  if (!given) {
    throw new Error(
      `Installer block for ${device.name}: no checksum for ${firmware}. Add a "sha256:" line, or the file to the plugin's \`checksums\`.`,
    );
  }
  const expected = normalizeSha256(given);
  if (!expected) throw new Error(`Installer block for ${device.name}: "${given}" is not a SHA-256 (64 hex digits).`);

  const t = textsFor(options.lang ?? pageLanguage(target), options.texts);
  const values = { device: device.name, version: settings['version'] ?? '' };
  const say = (template: string, extra: Record<string, string> = {}) => fill(template, { ...values, ...extra });

  addStyles();
  const root = element('div', 'lectio-installer');
  const title = element('p', 'lectio-installer-title');
  title.textContent = say(settings['version'] ? t.title : t.titleNoVersion);
  const status = element('p', 'lectio-installer-status');
  status.setAttribute('role', 'status');
  const bar = document.createElement('progress');
  bar.className = 'lectio-installer-progress';
  bar.max = 1;
  const actions = element('div', 'lectio-installer-actions');
  root.append(title, status, bar, actions);
  target.replaceChildren(root);

  const controller = new AbortController();
  let connection: DeviceConnection | undefined;
  let release: (() => void) | undefined;
  let disposed = false;

  const show = (state: string, message: string, ...controls: HTMLElement[]) => {
    if (disposed) return;
    root.dataset['state'] = state;
    status.textContent = message;
    actions.replaceChildren(...controls);
    bar.hidden = state !== 'working';
  };
  const progress = (fraction: number | undefined) => {
    if (fraction === undefined) bar.removeAttribute('value');
    else bar.value = fraction;
  };
  const button = (label: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };
  const downloadLink = () => {
    const link = document.createElement('a');
    link.href = firmware;
    link.download = '';
    link.textContent = t.download;
    return link;
  };
  const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  const letGo = async () => {
    const open = connection;
    connection = undefined;
    try {
      await open?.close?.();
    } catch (error) {
      console.error(error);
    }
  };

  const start = () => {
    if (!window.isSecureContext) {
      show('unsupported', t.insecure, ...(device.download ? [downloadLink()] : []));
      return;
    }
    const support = device.supported?.() ?? true;
    if (support !== true) {
      show('unsupported', support, ...(device.download ? [downloadLink()] : []));
      return;
    }
    show('ready', say(t.ready), button(say(t.connect), () => void connect()));
  };

  const connect = async () => {
    show('connecting', say(t.connecting));
    try {
      connection = await device.connect();
    } catch (error) {
      show('error', say(t.connectFailed, { error: messageOf(error) }), button(t.startOver, start));
      return;
    }
    if (disposed) return void letGo();
    show('connected', say(t.connected, { label: connection.label ?? device.name }), button(t.install, () => void install()));
  };

  const install = async () => {
    const open = connection;
    if (!open) return start();
    release = hold(say(t.hold));
    try {
      show('working', say(t.downloading));
      progress(0);
      const data = await download(new URL(firmware, document.baseURI).href, progress, controller.signal);
      if ((await sha256(data)) !== expected) {
        show('error', say(t.mismatch), button(t.startOver, start));
        return;
      }

      show('working', say(t.installing));
      progress(0);
      await open.install({
        data,
        settings,
        progress: (fraction) => progress(Math.min(Math.max(fraction, 0), 1)),
        signal: controller.signal,
      });
      show('done', say(t.done), button(t.startOver, start));
    } catch (error) {
      show('error', say(t.failed, { error: messageOf(error) }), button(t.startOver, start));
    } finally {
      release?.();
      release = undefined;
      await letGo();
    }
  };

  start();

  return () => {
    disposed = true;
    controller.abort();
    release?.();
    release = undefined;
    void letGo();
    target.replaceChildren();
  };
}

function textsFor(lang: InstallerLanguage, overrides: Partial<InstallerTexts> = {}): InstallerTexts {
  return { ...TEXTS[lang], ...overrides };
}

/** Norwegian if the nearest `lang` says so (`nb`, `nn`, `no`), else English. */
function pageLanguage(target: HTMLElement): InstallerLanguage {
  const lang = target.closest('[lang]')?.getAttribute('lang')?.toLowerCase() ?? '';
  return /^(nb|nn|no)\b/.test(lang) ? 'nb' : 'en';
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

/**
 * A few rules for layout, in `:where()` so any site style wins. Colours come
 * from the page (`currentColor`), so light and dark both work.
 */
const STYLES = `
:where(.lectio-installer) { display: grid; gap: 0.75rem; padding: 1rem 1.25rem; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 8px; }
:where(.lectio-installer) p { margin: 0; }
:where(.lectio-installer-title) { font-weight: 600; }
:where(.lectio-installer-progress) { width: 100%; }
:where(.lectio-installer-progress[hidden]) { display: none; }
:where(.lectio-installer-actions) { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; }
:where(.lectio-installer-actions:empty) { display: none; }
:where(.lectio-installer-actions) button { font: inherit; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: 6px; padding: 0.4rem 0.9rem; cursor: pointer; }
`;

function addStyles(): void {
  if (document.getElementById('lectio-installer-styles')) return;
  const style = document.createElement('style');
  style.id = 'lectio-installer-styles';
  style.textContent = STYLES;
  document.head.append(style);
}
