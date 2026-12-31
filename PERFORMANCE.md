# Measuring fit-filename

How much time does it take to build a complete filename, including its fixed parts? How much of the original title stays in memory if a caller holds on to the result?

## Results for 0.1.0

The tables show **nanoseconds per complete filename** on one AMD Ryzen 9 9900X (x64). Lower times are better. The ratio is the fastest eligible alternative’s time divided by the time for `fit-filename`. The Windows runs used native Node binaries. The Linux runs used Node 24 in a Debian Bookworm container on the same machine under WSL2.

`fit-filename` had the lowest median in 32 of 32 rows, with ratios from 1.063× to 1.985×. Looking at individual processes, it came first in 96 of 96 measurements. These results depend on the input distribution, runtime and machine. Treat narrow margins as ties in practice.

### Windows on Node 22.24.0

| Case | fit-filename | Next fastest | Method | Ratio |
| --- | ---: | ---: | --- | ---: |
| short | 29.6 | 43.3 | `minimal-utf8-truncate` | 1.463× |
| ascii | 72.2 | 143.3 | `encodeInto reused` | 1.985× |
| cache | 73.0 | 141.5 | `encodeInto reused` | 1.938× |
| accents | 97.2 | 182.6 | `encodeInto reused` | 1.879× |
| cjk | 154.9 | 175.8 | `sanitise-path (cut)` | 1.135× |
| emoji | 204.8 | 232.0 | `sanitise-path (cut)` | 1.133× |
| upload | 194.0 | 221.6 | `minimal-utf8-truncate` | 1.142× |
| large | 88.6 | 136.9 | `encodeInto reused` | 1.545× |

[Run 1](./bench/results/win32-22-1.json) · [Run 2](./bench/results/win32-22-2.json) · [Run 3](./bench/results/win32-22-3.json)

### Windows on Node 24.24.0

| Case | fit-filename | Next fastest | Method | Ratio |
| --- | ---: | ---: | --- | ---: |
| short | 71.7 | 85.3 | `minimal-utf8-truncate` | 1.190× |
| ascii | 104.7 | 146.0 | `encodeInto reused` | 1.394× |
| cache | 107.1 | 138.1 | `encodeInto reused` | 1.289× |
| accents | 160.7 | 224.3 | `sanitise-path (cut)` | 1.396× |
| cjk | 159.4 | 188.0 | `minimal-utf8-truncate` | 1.179× |
| emoji | 213.9 | 227.4 | `sanitise-path (cut)` | 1.063× |
| upload | 215.6 | 239.4 | `minimal-utf8-truncate` | 1.110× |
| large | 124.5 | 144.7 | `encodeInto reused` | 1.162× |

[Run 1](./bench/results/win32-24-1.json) · [Run 2](./bench/results/win32-24-2.json) · [Run 3](./bench/results/win32-24-3.json)

### Windows on Node 26.15.1

| Case | fit-filename | Next fastest | Method | Ratio |
| --- | ---: | ---: | --- | ---: |
| short | 66.5 | 76.0 | `minimal-utf8-truncate` | 1.143× |
| ascii | 92.9 | 125.4 | `encodeInto reused` | 1.350× |
| cache | 92.9 | 122.2 | `encodeInto reused` | 1.315× |
| accents | 114.6 | 157.3 | `encodeInto reused` | 1.373× |
| cjk | 159.7 | 175.4 | `encodeInto reused` | 1.098× |
| emoji | 211.2 | 231.8 | `sanitise-path (cut)` | 1.098× |
| upload | 126.2 | 239.4 | `minimal-utf8-truncate` | 1.897× |
| large | 108.3 | 128.9 | `encodeInto reused` | 1.190× |

[Run 1](./bench/results/win32-26-1.json) · [Run 2](./bench/results/win32-26-2.json) · [Run 3](./bench/results/win32-26-3.json)

### Linux on Node 24.24.0

| Case | fit-filename | Next fastest | Method | Ratio |
| --- | ---: | ---: | --- | ---: |
| short | 36.1 | 50.3 | `minimal-utf8-truncate` | 1.393× |
| ascii | 64.9 | 112.7 | `encodeInto reused` | 1.737× |
| cache | 65.2 | 108.4 | `encodeInto reused` | 1.663× |
| accents | 104.3 | 184.9 | `sanitise-path (cut)` | 1.773× |
| cjk | 123.1 | 146.6 | `sanitise-path (cut)` | 1.191× |
| emoji | 175.1 | 187.4 | `sanitise-path (cut)` | 1.070× |
| upload | 172.9 | 200.8 | `minimal-utf8-truncate` | 1.161× |
| large | 89.5 | 111.5 | `encodeInto reused` | 1.246× |

[Run 1](./bench/results/linux-24-1.json) · [Run 2](./bench/results/linux-24-2.json) · [Run 3](./bench/results/linux-24-3.json)

On Node 26.15.1 the two native controls left two usable bytes free in the upload case. For `0` followed by 107 copies of `Ж`, a 213-byte destination received 211 bytes. The two controls therefore have no timing for that row. The library checks for space left after `encodeInto`.

### The Node 22 change

The [first implementation](https://github.com/D2ubleAA/fit-filename/blob/231fac20f180b976be3b8c98e77e17411499e7c3/index.js) came within a nanosecond of the reused encoder on the 256 KiB case in Node 22. In [one of the three runs](./bench/results/previous/win32-22-2.json), the encoder was faster. Measuring a bounded slice brought the three-run median from 137.6 to 88.6 ns and avoids the 512-byte scratch buffer in Node 20 and 22. The extra code adds 39 compressed bytes. [Earlier Node 22 samples](./bench/results/previous/).

### Retained heap in bytes

| Environment | Control | slice | encodeInto + slice | fit-filename |
| --- | ---: | ---: | ---: | ---: |
| [Windows · 22](./bench/results/memory-win32-22.json) | 36,160 | 33,561,920 | 33,561,936 | 42,832 |
| [Windows · 24](./bench/results/memory-win32-24.json) | 36,152 | 33,561,912 | 33,561,928 | 44,280 |
| [Windows · 26](./bench/results/memory-win32-26.json) | 36,288 | 33,562,048 | 33,562,048 | 44,160 |
| [Linux · 24](./bench/results/memory-linux-24.json) | 47,920 | 33,561,928 | 33,561,944 | 44,296 |

The size check builds a browser-targeted ES2024 module with esbuild 0.28.2, minifies it and applies gzip level 9 on Node 24.24.0. The output is 1,602 bytes before gzip and 838 bytes after it. The npm tarball contains the readable source, types, manifest, README and license.

## Reproduce the measurements

```sh
npm ci --ignore-scripts
npm run check
npm run benchmark
npm run benchmark:memory
```

The scripts write JSON files to `artifacts/`. The checked-in timing data comes from [this revision](https://github.com/D2ubleAA/fit-filename/tree/b6122cd44c38737f7b09b56527d896d086733455). Save each run before repeating it on the same platform and Node major. Use `node bench/summary.mjs a.json b.json c.json` to compare three timing runs. The summary checks the raw samples and takes the median of each method's three run medians before ranking the methods.

For example, to verify the table for Linux from the checked-in samples, run

```sh
node bench/summary.mjs bench/results/linux-24-1.json bench/results/linux-24-2.json bench/results/linux-24-3.json
```

### Timing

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

All eight cases use a 255-byte limit. A [simple reference](./test/cases.mjs) counts the bytes of one Unicode code point at a time. Each method must return exactly the same 16 filenames as the reference to be timed on a row. A `mismatch` in the raw data is the zero-based index of the first different result. Changing an extension or leaving extra space can be a reasonable choice for a different API.

- The seven truncation helpers are `minimal-utf8-truncate`, `sanitise-path`, `string-byte-slice`, `truncate-utf8-bytes`, `unicode-byte-truncate`, `truncate-budget` and `@azghr/shorn`. Adapters measure the fixed parts with `Buffer.byteLength` on every call, truncate the title and put the pieces back together.
- Two native controls do the same work with `TextEncoder.encodeInto`. One allocates a new array per call and the other takes a subarray of a shared buffer. A caller with a known constant budget could precompute the lengths and the view.
- Four whole-name cleaners receive the complete name and, where supported, a length limit. These are `filenamify`, `sanitize-filename`, `sanitise-path` and `@arraypress/files`. They also handle characters and naming rules that this package leaves to the caller. [The lockfile](./package-lock.json) pins the tested versions.

The timer excludes fixture creation, output checks and warm-up. The harness calibrates batches to about 14 ms, rotates the starting method over 15 rounds and consumes the length and two characters of every result. It reports median nanoseconds per call. `--quick` runs a smaller development check.

### Retained memory

[The memory test](./bench/memory.mjs) creates 128 distinct 256 KiB strings and keeps just the resulting 255-character names. It measures the change in `heapUsed` after forced garbage collection. Each method runs in three fresh Node processes. The control builds the output directly from the first 251 bytes of the source buffer and adds `.txt`.

V8 can keep a large string alive through a short slice. When a long title shrinks substantially, `fitFilename` makes a detached copy of the result on the tested V8 versions. In browsers and on Node 24 and later the function also reuses a 512-byte encoding buffer. The heap deltas describe this retention test. They do not measure peak RSS, all temporary allocations or memory on other engines.

### End-to-end checks

[The integration tests](./integration/downloads.test.mjs) serve a file over HTTP on loopback. On a Linux filesystem with a 255-byte component limit, the controls reproduce `ENAMETOOLONG` with 256- and 257-byte temporary names and 256- and 274-byte UTF-8 filenames from `Content-Disposition`. The adjusted downloads must have exactly the expected name and payload. The numbered-copy test also checks the existing file after the download.
