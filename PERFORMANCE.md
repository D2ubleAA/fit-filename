# Measuring fit-filename

How much time does it take to build a complete filename, including its fixed parts? How much of the original title stays in memory if a caller holds on to the result?

## Reproduce the measurements

```sh
npm ci --ignore-scripts
npm run check
npm run benchmark
npm run benchmark:memory
```

The scripts write JSON files to `artifacts/`. Save each run before repeating it on the same platform and Node major. Use `node bench/summary.mjs a.json b.json c.json` to compare three timing runs. The summary checks the raw samples and takes the median of each method's three run medians before ranking the methods.

### Timing

[The benchmark](./bench/run.mjs) rotates through 16 titles per case. The prefix, suffix and byte limit stay fixed within each case. This models a batch of downloads or generated files with the same naming rule. It favors reusing work between calls. If the ID or extension changes every time, the one-entry cache in `fitFilename` misses. The function never caches the title.

| Case | Title | Fixed parts | Bytes reserved |
| --- | --- | --- | ---: |
| short | A report name that fits | `.pdf` | 0 |
| ascii | A long ASCII archive name | `-03.tar.gz` | 0 |
| cache | A nearly full cache key | `_fa30de94.webp` | 5 |
| accents | Spanish text with accents | ` (2).md` | 0 |
| cjk | A numbered Chinese title | ` 1.md` | 0 |
| emoji | Pairs of emoji | `图-` and `-🎨.png` | 11 |
| upload | Cyrillic text | 38-byte prefix and `.txt` | 0 |
| large | About 256 KiB of ASCII | `.txt` | 9 |

All eight cases use a 255-byte limit. A [simple reference](./test/cases.mjs) counts the bytes of one Unicode code point at a time. Each method must return exactly the same 16 filenames as the reference to be timed on a row. A `mismatch` in the raw data is the zero-based index of the first different result. Changing an extension or leaving extra space can be a reasonable choice for a different API.

- The seven truncation helpers are `minimal-utf8-truncate`, `sanitise-path`, `string-byte-slice`, `truncate-utf8-bytes`, `unicode-byte-truncate`, `truncate-budget` and `@azghr/shorn`. Adapters measure the fixed parts with `Buffer.byteLength` on every call, truncate the title and put the pieces back together.
- Two native controls do the same work with `TextEncoder.encodeInto`. One allocates a new array per call and the other takes a subarray of a shared buffer. A caller with a known constant budget could precompute the lengths and the view.
- Four whole-name cleaners receive the complete name and, where supported, a length limit. These are `filenamify`, `sanitize-filename`, `sanitise-path` and `@arraypress/files`. They also handle characters and naming rules that this package leaves to the caller. [The lockfile](./package-lock.json) pins the tested versions.

The timer excludes fixture creation, output checks and warm-up. The harness calibrates batches to about 14 ms, rotates the starting method over 15 rounds and consumes the length and two characters of every result. It reports median nanoseconds per call. `--quick` runs a smaller development check.

### Retained memory

[The memory test](./bench/memory.mjs) creates 128 distinct 256 KiB strings and keeps just the resulting 255-character names. It measures the change in `heapUsed` after forced garbage collection. Each method runs in three fresh Node processes. The control builds the output directly from the first 251 bytes of the source buffer and adds `.txt`.

V8 can keep a large string alive through a short slice. When a long title shrinks substantially, `fitFilename` makes a detached copy of the result on the tested V8 versions. The function also reuses a 512-byte encoding buffer. The heap deltas describe this retention test. They do not measure peak RSS, all temporary allocations or memory on other engines.

### End-to-end checks

[The integration tests](./integration/downloads.test.mjs) serve a file over HTTP on loopback. On a Linux filesystem with a 255-byte component limit, the controls reproduce `ENAMETOOLONG` with 256- and 257-byte temporary names and 256- and 274-byte UTF-8 filenames from `Content-Disposition`. The adjusted downloads must have exactly the expected name and payload. The numbered-copy test also checks the existing file after the download.
