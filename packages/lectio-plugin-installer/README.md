# @eventuras/lectio-plugin-installer

Firmware installers for [Lectio Docs](https://github.com/losol/lectio-docs). A
code block on a docs page becomes an installer: connect the device, download the
firmware, check it, send it, done.

The plugin does everything installers have in common. It checks the browser,
downloads the firmware and checks its SHA-256 before anything reaches the
device, and walks the reader through the steps in English or Norwegian. While it
installs, it keeps the reader on the page. What differs from device to device is
how to reach it (Web MIDI, WebUSB, Web Serial) and how to send it a file. That
part, the _device_, is yours. It lives with the device's project, under that
project's license.

```sh
npm install --save-dev @eventuras/lectio-plugin-installer
```

## Setting it up

The docs config publishes the firmware unchanged, and adds one installer per
kind of device:

```ts
// docs.config.ts
import { readFileSync } from 'node:fs';
import installer from '@eventuras/lectio-plugin-installer';

export default {
  output: '.lectio',
  sources: [{ glob: 'docs/**/*.md', target: '/' }],
  assets: [{ glob: 'build/firmware/*', target: '/firmware' }],
  plugins: [
    installer({
      fence: 'fm1-installer',
      module: './site/fm1-installer.js',
      lang: 'nb',
      placeholder: 'Installeringen trenger Chrome eller Edge, med JavaScript på.',
      checksums: { '/firmware/sloop.fwsc': readFileSync('build/firmware/sloop.sha256', 'utf8').trim() },
    }),
  ],
};
```

A page then says which file to install:

````markdown
```fm1-installer
firmware: /firmware/sloop.fwsc
version: 2.8.5
```
````

The page as built shows the placeholder, and so does a reader without
JavaScript. Once the page has loaded, the installer takes its place.

## The device

`module` points at the device's browser module, relative to the config. It
wraps the device's own protocol code, and default-exports `installerClient`:

```js
// site/fm1-installer.js — in the device's project, under its license
import { installerClient } from '@eventuras/lectio-plugin-installer/client';
import { sendFirmware } from './fm1ota.js'; // the device's own protocol code

export default installerClient({
  name: 'FM-1',
  supported: () =>
    'requestMIDIAccess' in navigator || 'Installing needs Web MIDI: use Chrome or Edge on a computer.',
  async connect() {
    const midi = await navigator.requestMIDIAccess({ sysex: true });
    const output = [...midi.outputs.values()].find((port) => port.name?.includes('FM-1'));
    const input = [...midi.inputs.values()].find((port) => port.name?.includes('FM-1'));
    if (!output || !input) throw new Error('No FM-1 found. Is it plugged in and switched on?');
    return {
      label: output.name,
      install: ({ data, progress, signal }) => sendFirmware({ input, output, data, progress, signal }),
      close: () => Promise.all([input.close(), output.close()]),
    };
  },
});
```

`sendFirmware` stands for whatever the device's code offers. A device has:

- **`name`**: what the reader calls it.
- **`supported()`** (optional): `true`, or a sentence for the reader saying
  what's missing. Safari and iOS have none of Web MIDI, WebUSB or Web Serial, so
  say which browsers work.
- **`connect()`**: finds the device and opens it. It runs on the reader's
  click, which browsers require before they show a device picker. Throw if the
  reader cancels or the device doesn't answer. The message is shown.
- **`download`** (optional): `true` offers the file as a download where the
  page can't install it. Use it for a device that also takes it another way, like
  a micro:bit as a USB drive.

`connect()` returns the open device:

- **`install({ data, settings, progress, signal })`** sends the firmware.
  `data` has already matched its checksum. `settings` holds the block's lines.
  Report `progress` from 0 to 1. Stop when `signal` aborts, which only happens
  after the reader has been asked and chose to leave mid-install. Throw on
  failure. The message is shown.
- **`label`** (optional): what was connected, such as `'FM-1 (firmware 2.8.4)'`.
- **`close()`** (optional): lets go of the device. It is called once,
  however the install ended.

## The block

One `key: value` per line. Blank lines and lines starting with `#` are skipped.

| Line | |
| --- | --- |
| `firmware:` | The file's URL, usually where `assets` published it. Required. |
| `sha256:` | Its checksum. Required, unless the plugin's `checksums` has the file. |
| `version:` | Shown in the heading. |
| anything else | Passed to the device in `settings`. |

A block without a firmware or a checksum isn't drawn. The placeholder stays,
and the reason goes to the browser console.

## Options

| Option | |
| --- | --- |
| `fence` | The blocks' language, such as `'fm1-installer'`. Required. |
| `module` | The device's browser module: a path relative to the config, or a package. Required. |
| `placeholder` | Text in the page as built, until the installer has loaded. Say what it needs. |
| `lang` | `'en'` or `'nb'`. Without it, the page's `lang` decides. |
| `texts` | Your own wording for any of the installer's texts, by name. See `InstallerTexts`. |
| `checksums` | SHA-256 by firmware URL, for blocks without a `sha256:` line. Read them from the build, so the docs never go stale. |
| `name` | The plugin's name in error messages. Defaults to the fence. |

The options are copied into the built site, so they must be plain data.

## Safety

- **No checksum, no install.** The file is downloaded whole and checked against
  its SHA-256 before the device is even asked to receive it. A mismatch stops
  there.
- **Secure pages only.** Browsers only reach devices from https (or localhost).
  On plain http the installer says so.
- **No headers needed.** Web MIDI, WebUSB and Web Serial are allowed on a page's
  own origin by default. A `Permissions-Policy` header that leaves them out
  turns them off.

## Styling

The installer is plain HTML: `.lectio-installer` with a `data-state`
attribute, then `.lectio-installer-title`, `.lectio-installer-status`
(`role="status"`), a `<progress>` and `.lectio-installer-actions`. It adds a few
layout rules in `:where()`, so any rule of the site's wins. Colours come from
the page, so it follows light and dark.

## License

MIT. A device's module carries its own project's license. A module under the
GPL that imports this plugin is fine.
