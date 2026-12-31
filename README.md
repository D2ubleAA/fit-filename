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

The [download tests](https://github.com/D2ubleAA/fit-filename/blob/main/integration/downloads.test.mjs) use a local HTTP server and check the saved filename and file contents. With `nodejs-file-downloader`, the adjustment happens in `onBeforeSave`. With `@xhmikosr/downloader`, the caller already knows the title and supplies `filename`.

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

Run `npm run benchmark` in the repository to compare complete filenames.

[Measurements, raw samples and reproduction steps](https://github.com/D2ubleAA/fit-filename/blob/main/PERFORMANCE.md)

## Compatibility

Zero runtime dependencies. Includes TypeScript declarations. Node.js 20.19 or 22.12 and later can also use `const { fitFilename } = require('fit-filename')`. Browsers need `TextEncoder.encodeInto`, `String.prototype.isWellFormed` and `String.prototype.toWellFormed`.

[ISC license](https://github.com/D2ubleAA/fit-filename/blob/main/LICENSE)
