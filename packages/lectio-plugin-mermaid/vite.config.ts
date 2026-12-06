import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf-8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Mermaid stays external: the host's bundler splits it out of the pages that
// don't render a diagram. The core is imported for types only, so nothing of
// it lands in the output either.
const externals = [...Object.keys(pkg.dependencies ?? {}), '@eventuras/lectio-docs'].map(
  (name) => new RegExp(`^${escapeRegex(name)}(/.*)?$`),
);

export default defineConfig({
  plugins: [dts({ entryRoot: 'src', outDir: 'dist', include: ['src/**/*'] })],
  build: {
    minify: false,
    sourcemap: true,
    lib: {
      entry: { index: 'src/index.ts', client: 'src/client.ts' },
      formats: ['es'],
    },
    rollupOptions: {
      external: externals,
      output: { entryFileNames: '[name].js' },
    },
  },
});
