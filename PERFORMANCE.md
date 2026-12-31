# Measuring fit-filename 0.1.1

We timed the construction of a complete filename on one AMD Ryzen 9 9900X (x64). Windows ran native Node binaries. Linux ran Node 24 in a Debian Bookworm container under WSL2 on the same machine. All times are **median nanoseconds per name**. Lower is better.

## A different ID for every upload

The [0.1.0 benchmark](https://github.com/D2ubleAA/fit-filename/blob/v0.1.0/PERFORMANCE.md) reused the same fixed parts within a batch. We missed an expensive case. With a fresh prefix on every call, the old cache copied a string that it would immediately discard.

| System · Node | 0.1.0 | 0.1.1 | Reused buffer |
| --- | ---: | ---: | ---: |
| Windows · 22 | 444.5 | **86.7** | 145.1 |
| Windows · 24 | 489.2 | **128.7** | 156.5 |
| Windows · 26 | 423.7 | **106.7** | 127.9 |
| Linux · 24 | 417.9 | **95.8** | 123.0 |

The prefix consists of a 36-character UUID-shaped ASCII identifier and `__`. With the four-byte extension there is room for 213 of the title’s 251 ASCII bytes. The timer excludes ID generation, path cleanup, collision lookup and I/O.

Version 0.1.1 can reuse one pair of fixed parts. After a run of hits ends, it waits up to 128 misses before storing another pair. Skipping those copies helps with rotating identifiers. A short batch that switches back to stable values can spend more calls measuring them. An ASCII fast path also skips the extra Unicode validation pass when the byte count matches the UTF-16 length. Every non-ASCII fixed part still has to be well formed. Short titles that fit even at three bytes per UTF-16 unit bypass the truncation loop.

## Full results

0.1.1 had the lowest median against the other packages and native controls in 44 of 44 cases. It led in 132 of 132 individual process comparisons. The ratio is the fastest eligible alternative’s time divided by the time for 0.1.1. The previous version is a separate baseline, excluded from the ratio. Both versions ran in each process. Against 0.1.0, this release had a lower median in 36 cases. The other eight took between 0.2 and 6.8 ns more per call, at most 5.0%. The largest absolute difference was the emoji case on Node 26 for Windows. Small margins can change between runs.

### Windows on Node 22.24.0

| Case | 0.1.0 | 0.1.1 | Next fastest | Method | Ratio |
| --- | ---: | ---: | ---: | --- | ---: |
| Short report | 29.5 | 30.5 | 42.5 | `minimal-utf8-truncate` | 1.393× |
| ASCII archive | 68.0 | 67.1 | 140.0 | `encodeInto reused` | 2.086× |
| Cache key | 68.7 | 66.1 | 136.1 | `encodeInto reused` | 2.059× |
| Accented title | 93.7 | 91.0 | 180.6 | `encodeInto reused` | 1.985× |
| Chinese title | 149.4 | 137.8 | 171.3 | `sanitise-path (cut)` | 1.243× |
| Emoji | 193.2 | 184.2 | 225.8 | `sanitise-path (cut)` | 1.226× |
| Upload ID, fixed | 187.2 | 174.9 | 215.7 | `minimal-utf8-truncate` | 1.233× |
| 256 KiB title | 95.3 | 83.7 | 138.9 | `encodeInto reused` | 1.659× |
| Copy 9, fixed | 65.6 | 65.1 | 129.6 | `encodeInto reused` | 1.991× |
| Changing counter | 81.6 | 72.4 | 137.9 | `encodeInto reused` | 1.905× |
| Changing upload ID | 444.5 | 86.7 | 145.1 | `encodeInto reused` | 1.674× |

Original workloads · [Run 1](./bench/results/0.1.1/results-win32-22-1.json) · [Run 2](./bench/results/0.1.1/results-win32-22-2.json) · [Run 3](./bench/results/0.1.1/results-win32-22-3.json)

Additional workloads · [Run 1](./bench/results/0.1.1/variable-win32-22-1.json) · [Run 2](./bench/results/0.1.1/variable-win32-22-2.json) · [Run 3](./bench/results/0.1.1/variable-win32-22-3.json)

### Windows on Node 24.24.0

| Case | 0.1.0 | 0.1.1 | Next fastest | Method | Ratio |
| --- | ---: | ---: | ---: | --- | ---: |
| Short report | 70.1 | 70.0 | 82.9 | `minimal-utf8-truncate` | 1.184× |
| ASCII archive | 104.9 | 102.4 | 136.6 | `encodeInto reused` | 1.334× |
| Cache key | 110.5 | 103.5 | 136.5 | `encodeInto reused` | 1.319× |
| Accented title | 158.4 | 152.5 | 218.0 | `sanitise-path (cut)` | 1.430× |
| Chinese title | 155.5 | 150.7 | 180.4 | `sanitise-path (cut)` | 1.197× |
| Emoji | 202.2 | 191.9 | 219.3 | `sanitise-path (cut)` | 1.143× |
| Upload ID, fixed | 199.2 | 185.9 | 243.1 | `minimal-utf8-truncate` | 1.308× |
| 256 KiB title | 129.1 | 113.7 | 134.9 | `encodeInto reused` | 1.186× |
| Copy 9, fixed | 98.1 | 96.5 | 131.2 | `encodeInto reused` | 1.360× |
| Changing counter | 130.1 | 116.2 | 137.8 | `encodeInto reused` | 1.186× |
| Changing upload ID | 489.2 | 128.7 | 156.5 | `encodeInto reused` | 1.216× |

Original workloads · [Run 1](./bench/results/0.1.1/results-win32-24-1.json) · [Run 2](./bench/results/0.1.1/results-win32-24-2.json) · [Run 3](./bench/results/0.1.1/results-win32-24-3.json)

Additional workloads · [Run 1](./bench/results/0.1.1/variable-win32-24-1.json) · [Run 2](./bench/results/0.1.1/variable-win32-24-2.json) · [Run 3](./bench/results/0.1.1/variable-win32-24-3.json)

### Windows on Node 26.15.1

| Case | 0.1.0 | 0.1.1 | Next fastest | Method | Ratio |
| --- | ---: | ---: | ---: | --- | ---: |
| Short report | 64.3 | 64.8 | 74.0 | `minimal-utf8-truncate` | 1.142× |
| ASCII archive | 89.9 | 91.7 | 117.3 | `encodeInto reused` | 1.279× |
| Cache key | 91.4 | 91.2 | 115.8 | `encodeInto reused` | 1.270× |
| Accented title | 111.4 | 110.7 | 158.8 | `encodeInto reused` | 1.435× |
| Chinese title | 150.5 | 144.4 | 173.8 | `encodeInto reused` | 1.204× |
| Emoji | 201.9 | 208.7 | 224.6 | `sanitise-path (cut)` | 1.076× |
| Upload ID, fixed | 119.2 | 125.1 | 235.2 | `minimal-utf8-truncate` | 1.880× |
| 256 KiB title | 108.0 | 101.2 | 120.2 | `encodeInto reused` | 1.188× |
| Copy 9, fixed | 87.1 | 86.8 | 113.5 | `encodeInto reused` | 1.308× |
| Changing counter | 107.6 | 96.4 | 119.6 | `encodeInto reused` | 1.241× |
| Changing upload ID | 423.7 | 106.7 | 127.9 | `encodeInto reused` | 1.199× |

Original workloads · [Run 1](./bench/results/0.1.1/results-win32-26-1.json) · [Run 2](./bench/results/0.1.1/results-win32-26-2.json) · [Run 3](./bench/results/0.1.1/results-win32-26-3.json)

Additional workloads · [Run 1](./bench/results/0.1.1/variable-win32-26-1.json) · [Run 2](./bench/results/0.1.1/variable-win32-26-2.json) · [Run 3](./bench/results/0.1.1/variable-win32-26-3.json)

### Linux on Node 24.24.0

| Case | 0.1.0 | 0.1.1 | Next fastest | Method | Ratio |
| --- | ---: | ---: | ---: | --- | ---: |
| Short report | 34.0 | 35.2 | 49.5 | `minimal-utf8-truncate` | 1.406× |
| ASCII archive | 68.7 | 68.9 | 108.7 | `encodeInto reused` | 1.578× |
| Cache key | 69.3 | 67.7 | 107.8 | `encodeInto reused` | 1.592× |
| Accented title | 105.0 | 109.5 | 178.0 | `encodeInto reused` | 1.626× |
| Chinese title | 121.4 | 118.9 | 149.3 | `sanitise-path (cut)` | 1.256× |
| Emoji | 174.8 | 164.9 | 187.1 | `sanitise-path (cut)` | 1.135× |
| Upload ID, fixed | 174.3 | 154.0 | 199.4 | `minimal-utf8-truncate` | 1.295× |
| 256 KiB title | 84.9 | 73.9 | 105.9 | `encodeInto reused` | 1.433× |
| Copy 9, fixed | 70.5 | 67.8 | 99.6 | `encodeInto reused` | 1.469× |
| Changing counter | 98.2 | 83.5 | 103.3 | `encodeInto reused` | 1.237× |
| Changing upload ID | 417.9 | 95.8 | 123.0 | `encodeInto reused` | 1.284× |

Original workloads · [Run 1](./bench/results/0.1.1/results-linux-24-1.json) · [Run 2](./bench/results/0.1.1/results-linux-24-2.json) · [Run 3](./bench/results/0.1.1/results-linux-24-3.json)

Additional workloads · [Run 1](./bench/results/0.1.1/variable-linux-24-1.json) · [Run 2](./bench/results/0.1.1/variable-linux-24-2.json) · [Run 3](./bench/results/0.1.1/variable-linux-24-3.json)

The native controls on Node 26.15.1 left two usable bytes free for a Cyrillic title in the fixed upload case. For `0` followed by 107 copies of `Ж`, a 213-byte destination received 211 bytes. That result differs from the reference, so those controls have no timing for that row.

## Retained heap in bytes

| Environment | Control | slice | encodeInto + slice | fit-filename |
| --- | ---: | ---: | ---: | ---: |
| [Windows · 22](./bench/results/0.1.1/memory-win32-22.json) | 36,160 | 33,561,920 | 33,561,936 | 42,520 |
| [Windows · 24](./bench/results/0.1.1/memory-win32-24.json) | 36,152 | 33,561,912 | 33,561,928 | 48,512 |
| [Windows · 26](./bench/results/0.1.1/memory-win32-26.json) | 36,288 | 33,562,048 | 33,562,048 | 48,400 |
| [Linux · 24](./bench/results/0.1.1/memory-linux-24.json) | 47,920 | 33,561,928 | 33,561,944 | 48,528 |

The size check builds a browser-targeted ES2024 module with esbuild 0.28.2, minifies it and applies gzip level 9 on Node 24.24.0. The output is 1,608 bytes before gzip and 841 bytes after it. The tarball contains the readable source, types, manifest, README and license.

## Reproduce the measurements

```sh
npm ci --ignore-scripts
npm run check
npm run benchmark
npm run benchmark:variable
npm run benchmark:memory
```

The [benchmark code](https://github.com/D2ubleAA/fit-filename/tree/8af72fce61befa64e8ea235eb4c03ce7639be8f7/bench) uses the published `fit-filename@0.1.0` as a development-only baseline. Each timing command writes a JSON file in `artifacts/`. Move it before repeating that command on the same platform and Node major. Use three fresh processes for each table. The [summary script](./bench/summary.mjs) checks the samples, then takes the median of each method’s three process medians before ranking the methods.

To check the numbers for Linux from the stored runs, use

```sh
node bench/summary.mjs bench/results/0.1.1/results-linux-24-1.json bench/results/0.1.1/results-linux-24-2.json bench/results/0.1.1/results-linux-24-3.json
node bench/summary.mjs bench/results/0.1.1/variable-linux-24-1.json bench/results/0.1.1/variable-linux-24-2.json bench/results/0.1.1/variable-linux-24-3.json
```

### Additional workloads

The [additional test](./bench/variable.mjs) cycles through 256 different 251-byte ASCII titles. It tests a fixed ` (9).mkv` suffix, then counters from ` (2).mkv` through ` (257).mkv`, then a different upload ID plus `__` before each title and `.txt` at the end. The spaces before the parentheses count. Titles, affixes and options are prepared outside the timer. A simple ASCII slice and the scalar reference must agree on all 256 outputs before any implementation is timed. The batches target 12 ms each.

### Original workloads


[The benchmark](./bench/run.mjs) rotates through 16 titles per case. The prefix, suffix and byte limit stay fixed within each case. This models a batch of downloads or generated files with the same naming rule. Each method receives the same options object for the entire batch. If the ID or extension changes every time, the one-entry cache in `fitFilename` misses. The function never caches the title.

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

All eight cases use a 255-byte limit. A [simple reference](./test/cases.mjs) counts the bytes of one Unicode code point at a time. Each method must return exactly the same filenames as the reference to be timed on a row. A `mismatch` in the raw data is the zero-based index of the first different result. Changing an extension or leaving extra space can be a reasonable choice for a different API.

- The [shared adapters](./bench/methods.mjs) include seven truncation helpers. They are `minimal-utf8-truncate`, `sanitise-path`, `string-byte-slice`, `truncate-utf8-bytes`, `unicode-byte-truncate`, `truncate-budget` and `@azghr/shorn`. Adapters measure the fixed parts with `Buffer.byteLength` on every call, truncate the title and put the pieces back together.
- Two native controls do the same work with `TextEncoder.encodeInto`. One allocates a new array per call and the other takes a subarray of a shared buffer. A caller with a known constant budget could precompute the lengths and the view.
- Four whole-name cleaners receive the complete name and, where supported, a length limit. These are `filenamify`, `sanitize-filename`, `sanitise-path` and `@arraypress/files`. They also handle characters and naming rules that this package leaves to the caller. [The lockfile](./package-lock.json) pins the tested versions.

The timer excludes fixture creation, output checks and warm-up. The original harness calibrates batches to about 14 ms, rotates the starting method over 15 rounds and consumes the length and two characters of every result. It reports median nanoseconds per call. `--quick` runs a smaller development check.

### Retained memory

[The memory test](./bench/memory.mjs) creates 128 distinct 256 KiB strings and keeps just the resulting 255-character names. It measures the change in `heapUsed` after forced garbage collection. Each method runs in three fresh Node processes. The control builds the output directly from the first 251 bytes of the source buffer and adds `.txt`.

V8 can keep a large string alive through a short slice. When a long title shrinks substantially, `fitFilename` makes a detached copy of the result on the tested V8 versions. In browsers and on Node 24 and later the function also reuses a 512-byte encoding buffer. The heap deltas describe this retention test. They do not measure peak RSS, all temporary allocations or memory on other engines.

### End-to-end checks

[The integration tests](./integration/downloads.test.mjs) serve a file over HTTP on loopback. On a Linux filesystem with a 255-byte component limit, the controls reproduce `ENAMETOOLONG` with 256- and 257-byte temporary names and 256- and 274-byte UTF-8 filenames from `Content-Disposition`. The adjusted downloads must have exactly the expected name and payload. The numbered-copy test also checks the existing file after the download.
