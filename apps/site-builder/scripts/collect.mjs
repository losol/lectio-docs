import { writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { collect } from '@eventuras/lectio-docs';
import { buildSearchIndex } from '@eventuras/lectio-docs/build-index';
import { generatePluginModule } from '@eventuras/lectio-docs/plugins';
import mermaid from '@eventuras/lectio-plugin-mermaid';

// Collect the repo-root `docs/` tree into this app's `.lectio/` directory, then
// build the search index from that manifest into `.lectio/public/`, which the
// Vite config serves at the site root. Both are generated, not committed.
const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(appDir, '../..');
const contentDir = join(appDir, '.lectio');

// The reference site's own config. Plugins are the site's business, not
// collect()'s, which ignores them; they are passed along so this reads like
// the docs.config a lectio CLI user writes.
const config = {
  output: '.lectio',
  // Reading order, not alphabetical: start here, then the CLI, then detail.
  sources: [
    { glob: 'docs/**/*.md', target: '/', order: ['getting-started', 'cli', 'guides', 'deployment'] },
  ],
  editUrl: 'https://github.com/losol/lectio-docs/edit/main/{path}',
  // Where a link to a file we don't publish goes — ../ROADMAP.md and the like.
  sourceUrl: 'https://github.com/losol/lectio-docs/blob/main/{path}',
  // Diagrams in our own docs — and the dogfood for the plugin contract.
  plugins: [mermaid({ lightTheme: 'neutral' })],
};

await collect({ rootDir: repoRoot, configDir: appDir, config });

await buildSearchIndex({
  contentDir,
  outputPath: join(contentDir, 'public', 'search-index.json'),
  log: (message) => console.log(message),
});

// The generic app code (content.server.ts, routes.ts) reads the content
// location from here — the same file the lectio CLI writes when it materializes
// this app for another repo. That shared indirection is what lets app/ be
// copied to the CLI template unchanged.
writeFileSync(join(appDir, 'lectio.config.json'), JSON.stringify({ contentDir }, null, 2) + '\n');

// The plugins, as a module the app imports: their client halves sit behind
// dynamic imports, so Vite splits each into its own chunk. Committed, and the
// output is deterministic, so a build leaves git clean — the same arrangement
// as site.config.ts, which the lectio CLI likewise overwrites with the
// consumer's own when it materializes this app.
writeFileSync(join(appDir, 'app', 'plugins.generated.ts'), generatePluginModule(config.plugins));
