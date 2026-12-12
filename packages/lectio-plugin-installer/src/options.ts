import type { InstallerLanguage, InstallerTexts } from './texts.js';

/**
 * The installer plugin as the docs config sets it up. It travels from the
 * config into generated code, so it must be JSON: no functions.
 */
export interface InstallerOptions {
  /** The fence language of the device's blocks: `'fm1-installer'`. */
  fence: string;

  /**
   * The device's browser module: a path relative to the docs config, or a
   * package. Its default export is `installerClient(device)`.
   */
  module: string;

  /** The plugin's name, for error messages. @default the fence */
  name?: string;

  /**
   * Shown in the page as built, until the installer has loaded — and to
   * readers without JavaScript. Say what the installer needs.
   * @default a sentence in `lang` saying the installer needs JavaScript
   */
  placeholder?: string;

  /**
   * The language of the installer's texts. Without it, the page's `lang`
   * decides: Norwegian (`nb`, `nn`, `no`) or English.
   */
  lang?: InstallerLanguage;

  /** Your own wording for any text, in place of the built-in one. */
  texts?: Partial<InstallerTexts>;

  /**
   * SHA-256 checksums by firmware URL, for blocks that don't carry their own
   * `sha256:` line — read from the build's output, so the docs never go stale:
   *
   * ```ts
   * checksums: { '/firmware/sloop.fwsc': readFileSync('build/sloop.sha256', 'utf8').trim() }
   * ```
   */
  checksums?: Record<string, string>;
}

/** What the browser half gets: the options it needs, checked and normalized. */
export interface InstallerClientOptions {
  fence: string;
  lang?: InstallerLanguage;
  texts?: Partial<InstallerTexts>;
  checksums?: Record<string, string>;
}
