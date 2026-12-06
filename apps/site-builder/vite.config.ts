import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

/**
 * Files served unchanged at the site root: the docs config's assets, the
 * images and media pages embed, and the search index. collect() and the
 * index builder put them all in `public/` inside the collected content, so
 * that is the public dir — located through the same lectio.config.json the
 * rest of the app reads, written by this app's collect script (the demo) or
 * by the lectio CLI.
 */
function publicDir(): string {
  const config = join(process.cwd(), 'lectio.config.json');
  if (!existsSync(config)) return 'public';
  const { contentDir } = JSON.parse(readFileSync(config, 'utf-8')) as { contentDir: string };
  return join(contentDir, 'public');
}

export default defineConfig({
  plugins: [reactRouter()],
  publicDir: publicDir(),
  // The `lectio` CLI symlinks the site's dependencies in from wherever the
  // package was installed (npx cache, pnpm store, …), whose realpaths sit
  // outside the materialized site dir. Let the dev server read them — otherwise
  // React Router's default client entry can't load and the page renders blank.
  // Dev-server only; the static build is unaffected.
  server: { fs: { strict: false } },
});
