# fit-filename

[![version](https://img.shields.io/npm/v/fit-filename.svg?style=flat&label=version&color=2563eb)](https://www.npmjs.com/package/fit-filename)
[![downloads](https://img.shields.io/npm/dm/fit-filename.svg?style=flat&label=downloads&color=0f766e)](https://www.npmjs.com/package/fit-filename)
[![tests](https://img.shields.io/github/actions/workflow/status/D2ubleAA/fit-filename/test.yml?branch=main&style=flat&label=tests)](https://github.com/D2ubleAA/fit-filename/actions/workflows/test.yml)
[![license](https://img.shields.io/badge/license-ISC-6554c0.svg?style=flat)](https://github.com/D2ubleAA/fit-filename/blob/main/LICENSE)

Keep the extension, copy number and upload ID when a filename is too long. `fitFilename` shortens just the title to fit a UTF-8 byte limit. You can also leave room for a temporary suffix like `.download`.

```sh
npm install fit-filename
```

```js
import { fitFilename } from 'fit-filename'

fitFilename('東京の旅', { suffix: '-2.pdf', maxBytes: 15 })
// '東京の-2.pdf'

fitFilename('Release notes', { prefix: '42-', suffix: ' (2).md' })
// '42-Release notes (2).md'
```

In the first example, `-2.pdf` takes six bytes. The nine bytes left fit exactly three Japanese characters.

## Leave room for a temporary file

A downloader that saves `report.pdf.download` before renaming it to `report.pdf` needs nine extra bytes. On a filesystem with a 255-byte limit, even a valid 247-byte name can fail with `ENAMETOOLONG`.

```js
const filename = fitFilename('x'.repeat(244), {
  suffix: '.pdf',
  reserveBytes: 9
})

Buffer.byteLength(filename)               // 246
Buffer.byteLength(filename + '.download') // 255
```

The [download tests](https://github.com/D2ubleAA/fit-filename/blob/main/integration/downloads.test.mjs) use a local HTTP server and check the saved filename and file contents. With `nodejs-file-downloader`, the adjustment happens in `onBeforeSave`, after the client chooses a copy number. The test keeps `_2.pdf` intact and checks that the original file is untouched. With `@xhmikosr/downloader`, the caller already knows the title and supplies `filename`.

## API

```ts
fitFilename(stem: string, options?: FitFilenameOptions): string
```

| Option | Default | What it does |
| --- | --- | --- |
| `prefix` | `''` | Keeps text such as an ID before the title. |
| `suffix` | `''` | Keeps the entire ending, including dots, spaces and counters like `-03.tar.gz`. |
| `maxBytes` | `255` | Limits one filename component in UTF-8 bytes. Choose a value for your target filesystem. |
| `reserveBytes` | `0` | Leaves space for bytes another tool will append later. |

Pass the extension in `suffix` if you need to keep it. The function treats every character in `stem` as part of the title. It keeps the longest prefix that fits, stopping at a Unicode code point boundary. A combining accent or a multi-code-point emoji can still be split. Lone surrogates in the title become `U+FFFD`.

The byte counts must be safe integers with `0 ≤ reserveBytes < maxBytes`. Invalid counts, malformed fixed parts or too little room for the first code point throw a `RangeError`. The title, prefix and suffix must be strings.

Validate path separators and reserved names separately. Two titles can shorten to the same name. Put a unique ID in a fixed part when that matters.

## Performance

### A different upload ID on every call

The old version copied every new ID into a one-entry cache. With a different ID for each file, those copies were wasted. Version 0.1.1 samples cache writes and still counts the bytes of every new ID.

Here is the median time in nanoseconds to assemble one filename with a changing 38-byte prefix, a 251-byte ASCII title and `.txt`. Lower is better. The native control uses `TextEncoder.encodeInto` with a shared buffer.

| System · Node | 0.1.0 | 0.1.1 | Reused buffer |
| --- | ---: | ---: | ---: |
| Windows · 22 | 444.5 | **86.7** | 145.1 |
| Windows · 24 | 489.2 | **128.7** | 156.5 |
| Windows · 26 | 423.7 | **106.7** | 127.9 |
| Linux · 24 | 417.9 | **95.8** | 123.0 |

### How the other cases compare

We tested ten npm packages and two native controls on one Ryzen 9 9900X. `fit-filename` had the lowest median among those alternatives in **32 of 32** original cases and **12 of 12** additional cases. The table divides the fastest eligible alternative’s time by ours. A value of 1.25× means the alternative took 25% longer.

| Title / Node.js | Windows · 22 | Windows · 24 | Windows · 26 | Linux · 24 |
| --- | ---: | ---: | ---: | ---: |
| Short report | 1.39× | 1.18× | 1.14× | 1.41× |
| ASCII archive | 2.09× | 1.33× | 1.28× | 1.58× |
| Cache key | 2.06× | 1.32× | 1.27× | 1.59× |
| Accented title | 1.98× | 1.43× | 1.43× | 1.63× |
| Chinese title | 1.24× | 1.20× | 1.20× | 1.26× |
| Emoji | 1.23× | 1.14× | 1.08× | 1.13× |
| Upload ID, fixed | 1.23× | 1.31× | 1.88× | 1.29× |
| 256 KiB title | 1.66× | 1.19× | 1.19× | 1.43× |
| Copy 9, fixed | 1.99× | 1.36× | 1.31× | 1.47× |
| Changing counter | 1.90× | 1.19× | 1.24× | 1.24× |
| Changing upload ID | 1.67× | 1.22× | 1.20× | 1.28× |

The first eight rows reuse the same prefix and suffix within each batch. The last three rotate through 256 inputs. We require identical filenames before timing a method. We also included 0.1.0 as a baseline in each run. It was ahead by 0.2 to 6.8 ns in eight cases. These measurements cover filename construction on one machine. Small margins can change between runs.

The browser module is **841 bytes** minified and gzipped. On Windows with Node 24, keeping 128 short filenames derived from 256 KiB titles retained **47.4 KiB** of JS heap. Plain `slice` retained **32.0 MiB** on the same inputs.

[Results including the previous version, raw samples and reproduction steps](https://github.com/D2ubleAA/fit-filename/blob/v0.1.1/PERFORMANCE.md)

## Compatibility

Zero runtime dependencies. Includes TypeScript declarations. CommonJS works on Node.js 20.19.x and Node.js 22.12 or later via `const { fitFilename } = require('fit-filename')`. Browsers need `TextEncoder.encodeInto`, `String.prototype.isWellFormed` and `String.prototype.toWellFormed`.

[ISC license](https://github.com/D2ubleAA/fit-filename/blob/main/LICENSE)
