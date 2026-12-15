---
title: Plugins
description: Diagrams and other extras, each in its own package
---

# Plugins

Markdown covers most of what docs need. A plugin covers some of the rest — a
diagram drawn from a code block, say — without its dependencies landing in
Lectio, or in the pages that don't use it.

## Diagrams with Mermaid

Install the plugin next to your docs config, and add it to the config:

```sh
npm install --save-dev @eventuras/lectio-plugin-mermaid
```

```ts
// docs.config.ts
import mermaid from '@eventuras/lectio-plugin-mermaid';

export default {
  output: '.lectio',
  sources: [{ glob: 'docs/**/*.md', target: '/' }],
  plugins: [mermaid()],
};
```

Every code block fenced as `mermaid` is then drawn as a diagram:

````markdown
```mermaid
flowchart LR
  docs["docs/**/*.md"] --> build["lectio build"] --> site["dist/"]
```
````

The page is built with the block as ordinary code, and the diagram takes its
place once the plugin has loaded in the browser. So a reader without
JavaScript still sees the source, and so does everyone when the diagram has a
syntax error — the error goes to the browser console instead. Diagrams follow
the site's light and dark switch.

The options all have defaults:

```ts
mermaid({
  lightTheme: 'neutral', // Mermaid's theme in light mode; 'default' unless set
  darkTheme: 'dark', // and in dark mode
  config: { flowchart: { curve: 'basis' } }, // anything else mermaid.initialize takes
});
```

Options are copied into the built site, so they have to be plain data: strings,
numbers, booleans, arrays and objects. The config is checked before anything is
built, and a function among the options fails right away, naming where it is.

## Installing firmware

[`@eventuras/lectio-plugin-installer`](../../packages/lectio-plugin-installer/README.md)
turns a code block into an installer. The reader connects the device, and the
firmware is downloaded, checked against its SHA-256 and sent. The plugin handles
what every installer needs: the browser check, the checksum, the steps and
their texts in English or Norwegian, and keeping the reader on the page while it
installs. How to reach the device and send it a file is the device's own code,
and stays in the device's project:

```ts
// docs.config.ts
import installer from '@eventuras/lectio-plugin-installer';

export default {
  // …
  assets: [{ glob: 'build/firmware/*', target: '/firmware' }],
  plugins: [installer({ fence: 'fm1-installer', module: './site/fm1-installer.js' })],
};
```

````markdown
```fm1-installer
firmware: /firmware/sloop.fwsc
sha256: 6d9cb8a269df1bf80368ea715aa2f557944b20c7163a3dbb281df2549ce41f3b
```
````

The package's README shows the device module, with Web MIDI as the example.

## How it works

A plugin has two halves, because the config is read in Node and the pages are
drawn in a browser. Functions can't make that trip, so the config half is plain
data: a name, the fence languages the plugin draws, and the module that draws
them.

```mermaid
flowchart LR
  subgraph build ["lectio build, in Node"]
    config["docs.config<br>plugins: [mermaid()]"] --> generated["plugin module<br>one import() per plugin"]
  end
  subgraph browser ["The browser"]
    page["a page with a<br>mermaid block"] --> client["the plugin's client,<br>loaded on first use"] --> diagram["the diagram"]
  end
  generated --> page
```

Lectio writes the configured plugins into a module the site imports, with each
plugin's browser half behind a dynamic `import()`. The bundler splits it into
its own files, which load the first time a page has one of the plugin's
blocks. Mermaid is a few megabytes; a page without a diagram loads none of it.

The `lectio` CLI takes plugin packages from your install, not its own, so the
version is the one your config was written against.

## Writing your own

A plugin of your repo's own needs no package. Point `client.module` at a file,
relative to the config:

```ts
// docs.config.ts
export default {
  // …
  plugins: [
    {
      name: 'csv',
      fences: ['csv'],
      client: { module: './docs/plugins/csv.ts', options: { header: true } },
    },
  ],
};
```

The file's default export is called once, with the options, the first time one
of its blocks is drawn. It returns a renderer per fence language:

```ts
// docs/plugins/csv.ts
import type { PluginClientFactory } from '@eventuras/lectio-docs/plugins/runtime';

const csv: PluginClientFactory<{ header?: boolean }> = ({ header = false }) => ({
  fences: {
    csv(target, source) {
      const table = document.createElement('table');
      source
        .trim()
        .split('\n')
        .forEach((line, index) => {
          const row = table.insertRow();
          for (const text of line.split(',')) {
            const cell = document.createElement(header && index === 0 ? 'th' : 'td');
            cell.textContent = text.trim();
            row.append(cell);
          }
        });
      target.replaceChildren(table);
    },
  },
});

export default csv;
```

A renderer gets an empty element, the code inside the fence, and a context:

- **Draw into the element, and only there.** It is yours until the block goes
  away. It sits in the page itself, not a shadow root, so the site's styles
  apply.
- **Return a cleanup function** if you leave anything running — a listener, an
  observer, a timer. It runs when the block goes away.
- **Throw, or reject, when you can't draw.** The block stays as code.
- **Import heavy dependencies inside the renderer** (`await import('…')`), so
  they load with the first block and not before.
- **Hold the page while something must not be interrupted.**
  `context.hold('Installing firmware')` makes the browser ask before the tab
  closes and the site ask before it navigates, naming what is going on; call
  the function it returns when done. A block that goes away anyway lets go of
  its holds.

A renderer may be async, and the block can go away while it runs; Lectio
cleans up after one that finishes too late, so the renderer doesn't have to
check.

Until the renderer has drawn, the block shows its code. When the code is
settings rather than something to read — an installer's, say — give the fence
a placeholder instead, plain text shown in the prerendered page, without
JavaScript, and when drawing fails:

```ts
fences: [
  {
    language: 'fm1-installer',
    placeholder: 'Installing needs Chrome or Edge, with JavaScript on.',
  },
],
```

To share a plugin, publish it with two entry points: the config half, a
function that returns the plugin's data, and the browser half that
`client.module` names. Keep the config half free of browser code — it runs in
Node, with the config. [`@eventuras/lectio-plugin-mermaid`](../../packages/lectio-plugin-mermaid/README.md)
is a small example of the whole arrangement.

The contract isn't tied to React or to this site: a renderer draws into a plain
element, and any host can mount one. The
[core package's README](../../packages/lectio-docs/README.md) shows how.
