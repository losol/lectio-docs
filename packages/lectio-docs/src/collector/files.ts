import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

import type { PublicFile } from '../content/types.js';

/**
 * Files published next to the pages, unchanged: the config's `assets`, and
 * the images and media the documents embed. Everything lands under
 * `<output>/public`, laid out by URL, so a host serves that directory as is.
 */
export class PublicFiles {
  private readonly byUrl = new Map<string, PublicFile>();

  constructor(
    private readonly rootDir: string,
    private readonly outputDir: string,
  ) {}

  /**
   * Copy `sourcePath` (absolute) to be served at `path`, a URL path as it
   * reads, not yet percent-encoded: `/firmware/sloop 2.fwsc`. The same file at
   * the same path is copied once; two different files claiming one path is an
   * error, since one of them would silently replace the other. Returns the
   * URL to reference it by.
   */
  add(sourcePath: string, path: string): string {
    const url = path.split('/').map(encodeURIComponent).join('/');
    const source = relative(this.rootDir, sourcePath).split(sep).join('/');
    const existing = this.byUrl.get(url);
    if (existing) {
      if (existing.source === source) return url;
      throw new Error(`Two files would be published at ${path}: ${existing.source} and ${source}`);
    }

    // On disk as the path reads: a static host decodes the URL before it
    // looks for the file.
    const file = `public${path}`;
    const target = join(this.outputDir, ...file.split('/'));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(sourcePath, target);
    this.byUrl.set(url, { url, file, source });
    return url;
  }

  /** Every published file, in URL order so the manifest is stable. */
  list(): PublicFile[] {
    return [...this.byUrl.values()].sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
  }
}

/** Where embedded files are published: their repo-relative path under this. */
export const MEDIA_PREFIX = '/_media/';

/**
 * Publish the local files a document embeds and point the document at them.
 *
 * Covers inline images, `![alt](images/fm1.png)`, and the `src` (and a
 * video's `poster`) of `<img>`, `<audio>`, `<video>` and `<source>`. A path is
 * resolved against the document, the way it reads on disk and on the forge;
 * the file is published at `/_media/` plus its repo-relative path, and the
 * reference is rewritten to that URL. The collected document moves (README.md
 * becomes the package's name, targets remap whole trees), which is why a
 * relative path can't simply be left as written.
 *
 * Left alone: anything that isn't a relative path to an existing file in the
 * repo, markdown files (those are links between pages), and everything inside
 * code — a fenced block or an inline code span shows syntax, it doesn't embed.
 * Files a page links to for download belong in `assets`.
 */
export function publishEmbeds(
  body: string,
  documentPath: string,
  rootDir: string,
  files: PublicFiles,
): string {
  const publish = (reference: string): string | null => {
    if (reference === '' || reference.startsWith('#') || reference.startsWith('/') || ABSOLUTE.test(reference)) {
      return null;
    }
    const suffixAt = reference.search(/[?#]/);
    const path = suffixAt === -1 ? reference : reference.slice(0, suffixAt);
    const suffix = suffixAt === -1 ? '' : reference.slice(suffixAt);
    if (/\.mdx?$/i.test(path)) return null;

    const file = resolve(dirname(documentPath), safeDecode(path));
    const repoPath = relative(rootDir, file);
    if (repoPath === '' || repoPath.startsWith('..') || !existsSync(file) || !statSync(file).isFile()) {
      return null;
    }

    return files.add(file, MEDIA_PREFIX + repoPath.split(sep).join('/')) + suffix;
  };

  return mapOutsideCode(body, (text) =>
    text
      .replace(INLINE_IMAGE, (match, open: string, angled?: string, bare?: string) => {
        const url = publish(angled ?? bare ?? '');
        if (url === null) return match;
        return open + (angled === undefined ? url : `<${url}>`);
      })
      .replace(MEDIA_TAG, (tag: string) =>
        tag.replace(MEDIA_ATTRIBUTE, (match, lead: string, quote: string, value: string) => {
          const url = publish(value);
          return url === null ? match : lead + quote + url + quote;
        }),
      ),
  );
}

// `scheme:` or protocol-relative `//host`.
const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

// `![alt](` then `<destination>` or a bare one. The match ends with the
// destination, so the alt text and any title after it stay as they were.
const INLINE_IMAGE = /(!\[[^\]\n]*\]\(\s*)(?:<([^<>\n]*)>|([^\s)]+))/g;

const MEDIA_TAG = /<(?:img|audio|video|source)\b[^>]*>/gi;
// `src="…"` or `poster='…'`, as its own attribute: after whitespace, so a
// `data-src` stays the author's business.
const MEDIA_ATTRIBUTE = /(\s(?:src|poster)\s*=\s*)(["'])([^"'\n]*)\2/gi;

/**
 * Apply `transform` to the parts of a markdown body that aren't code: fenced
 * blocks are passed through whole, and inline code spans within a line too.
 */
function mapOutsideCode(body: string, transform: (text: string) => string): string {
  const lines = body.split('\n');
  let fence: { char: string; length: number } | null = null;

  return lines
    .map((line) => {
      const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (fence) {
        if (marker && marker[0] === fence.char && marker.length >= fence.length && line.trim() === marker) {
          fence = null;
        }
        return line;
      }
      if (marker) {
        fence = { char: marker[0] as string, length: marker.length };
        return line;
      }
      // Odd segments are code spans (`code` or ``code``), kept as written.
      return line
        .split(/(`+[^`]*?`+)/)
        .map((segment, index) => (index % 2 === 1 ? segment : transform(segment)))
        .join('');
    })
    .join('\n');
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
