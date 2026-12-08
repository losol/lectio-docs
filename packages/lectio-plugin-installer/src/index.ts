import type { LectioPlugin } from '@eventuras/lectio-docs/plugins';

import { normalizeSha256 } from './firmware.js';
import type { InstallerClientOptions, InstallerOptions } from './options.js';
import { LANGUAGES, TEXT_KEYS, TEXTS } from './texts.js';

export type { InstallerClientOptions, InstallerOptions } from './options.js';
export type { InstallerLanguage, InstallerTexts } from './texts.js';
export type { DeviceConnection, InstallerDevice, InstallJob } from './device.js';

/**
 * The plugin as the docs config sees it. Spelled out rather than typed as
 * `LectioPlugin`, so the published types don't depend on the core being
 * installed where the config is.
 */
export interface InstallerPlugin {
  name: string;
  fences: [{ language: string; placeholder: string }];
  client: { module: string; options: InstallerClientOptions };
}

/**
 * Install firmware from a docs page. One call per kind of device:
 *
 * ```ts
 * // docs.config.ts
 * import installer from '@eventuras/lectio-plugin-installer';
 *
 * export default {
 *   // …
 *   assets: [{ glob: 'build/*.fwsc', target: '/firmware' }],
 *   plugins: [installer({ fence: 'fm1-installer', module: './site/fm1-installer.js', lang: 'nb' })],
 * };
 * ```
 *
 * This half only describes the plugin, and runs in Node with the config.
 * The device's module, which talks to the device, runs in the browser.
 */
export default function installer(options: InstallerOptions): InstallerPlugin {
  const { fence, module, name = fence, placeholder, lang, texts, checksums } = options;
  const where = `Installer plugin${typeof name === 'string' && name ? ` "${name}"` : ''}`;

  if (typeof fence !== 'string' || !fence.trim()) {
    throw new Error(`${where}: \`fence\` must name the blocks' language, e.g. 'fm1-installer'.`);
  }
  if (typeof module !== 'string' || !module.trim()) {
    throw new Error(`${where}: \`module\` must point at the device's browser module.`);
  }
  if (placeholder !== undefined && (typeof placeholder !== 'string' || !placeholder.trim())) {
    throw new Error(`${where}: \`placeholder\` must be text.`);
  }
  if (lang !== undefined && !LANGUAGES.includes(lang)) {
    throw new Error(`${where}: \`lang\` must be one of ${LANGUAGES.map((l) => `'${l}'`).join(', ')}, got ${JSON.stringify(lang)}.`);
  }
  for (const [key, text] of Object.entries(texts ?? {})) {
    if (!(TEXT_KEYS as string[]).includes(key)) {
      throw new Error(`${where}: there is no text called "${key}". The texts are ${TEXT_KEYS.join(', ')}.`);
    }
    if (typeof text !== 'string') throw new Error(`${where}: the "${key}" text must be a string.`);
  }

  const normalized: Record<string, string> = {};
  for (const [url, value] of Object.entries(checksums ?? {})) {
    const hex = typeof value === 'string' ? normalizeSha256(value) : undefined;
    if (!hex) throw new Error(`${where}: the checksum for ${url} is not a SHA-256 (64 hex digits).`);
    normalized[url] = hex;
  }

  const clientOptions: InstallerClientOptions = {
    fence,
    ...(lang ? { lang } : {}),
    ...(texts && Object.keys(texts).length > 0 ? { texts } : {}),
    ...(Object.keys(normalized).length > 0 ? { checksums: normalized } : {}),
  };

  const plugin: InstallerPlugin = {
    name,
    fences: [{ language: fence, placeholder: placeholder ?? texts?.placeholder ?? TEXTS[lang ?? 'en'].placeholder }],
    client: { module, options: clientOptions },
  };
  return plugin satisfies LectioPlugin;
}
