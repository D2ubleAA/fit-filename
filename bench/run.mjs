import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { fitFilename } from 'fit-filename'
import { reference } from '../test/cases.mjs'
import legacy from 'truncate-utf8-bytes'
import unicode from 'unicode-byte-truncate'
import minimal from 'minimal-utf8-truncate'
import slice from 'string-byte-slice'
import { truncateUtf8Bytes, sanitiseFilename } from 'sanitise-path'
import { truncate } from 'truncate-budget'
import { shorn } from '@azghr/shorn'
import { sanitize as arraypress } from '@arraypress/files'
import sanitize from 'sanitize-filename'
import filenamify from 'filenamify'

const encoder = new TextEncoder()
const scratch = new Uint8Array(255)
const compose = fn => (s, o) => {
  const available = o.maxBytes - o.reserveBytes - Buffer.byteLength(o.prefix) - Buffer.byteLength(o.suffix)
  return o.prefix + fn(s, available) + o.suffix
}
const whole = fn => (s, o) => fn(o.prefix + s + o.suffix, o.maxBytes - o.reserveBytes)

// Keep the original eight workloads and controls from the feasibility study.
// A method is timed on a row only when it produces the same 16 filenames.
const implementations = {
  'fit-filename': fitFilename,
  'encodeInto reused': compose((s, n) => s.slice(0, encoder.encodeInto(s, scratch.subarray(0, n)).read)),
  'encodeInto new': compose((s, n) => s.slice(0, encoder.encodeInto(s, new Uint8Array(n)).read)),
  'string-byte-slice': compose((s, n) => slice(s, 0, n)),
  'minimal-utf8-truncate': compose(minimal),
  'sanitise-path (cut)': compose(truncateUtf8Bytes),
  'truncate-utf8-bytes': compose(legacy),
  'unicode-byte-truncate': compose(unicode),
  'truncate-budget': compose((s, n) => truncate(s, { maxBytes: n, marker: '' }).text),
  '@azghr/shorn': compose(shorn),
  'filenamify': whole((s, maxLength) => filenamify(s, { maxLength })),
  'sanitize-filename': whole(s => sanitize(s)),
  'sanitise-path (clean)': whole((s, maxBytes) => sanitiseFilename(s, { maxBytes })),
  '@arraypress/files': whole((s, maxBytes) => arraypress(s, { maxBytes }))
}

const fixtures = [
  ['short', i => 'report-' + i + '-jan-12', '', '.pdf', 0],
  ['ascii', i => 'archive-' + i + 'a'.repeat(280), '', '-03.tar.gz', 0],
  ['cache', i => 'id' + i + 'a'.repeat(242), '', '_fa30de94.webp', 5],
  ['accents', i => 'Borrador' + i + 'íéü'.repeat(50), '', ' (2).md', 0],
  ['cjk', i => '第' + i + '話' + '文'.repeat(100), '', ' 1.md', 0],
  ['emoji', i => i + '🎯📄'.repeat(48), '图-', '-🎨.png', 11],
  ['upload', i => i + 'Ж'.repeat(107), 'e'.repeat(36) + '__', '.txt', 0],
  ['large', i => 'i' + i + 'x'.repeat(262142), '', '.txt', 9]
]

let checksum = 0
function run(fn, input, options, count) {
  let sum = 0
  const t = performance.now()
  for (let i = 0; i < count; i++) {
    const name = fn(input[i & 15], options)
    sum += name.length + name.charCodeAt(1) + name.charCodeAt(name.length - 2)
  }
  const elapsed = performance.now() - t
  checksum ^= sum
  return elapsed
}

const quick = process.argv.includes('--quick')
const rounds = quick ? 7 : 15
const report = []
for (const [id, make, prefix, suffix, reserveBytes] of fixtures) {
  const input = Array.from({ length: 16 }, (_, i) => make(i))
  const options = { prefix, suffix, reserveBytes, maxBytes: 255 }
  const expected = input.map(s => reference(s, options))
  const rows = []
  const methods = Object.entries(implementations)
  for (const [name, fn] of (quick ? methods.slice(0, 7) : methods)) {
    const failed = input.findIndex((s, i) => fn(s, options) !== expected[i])
    if (failed >= 0) {
      if (fn === fitFilename) throw Error('Incorrect output for ' + id)
      rows.push({ name, mismatch: failed })
      continue
    }
    let count = 1
    let time
    for (;;) {
      time = run(fn, input, options, count)
      if (time >= 3 || count >= 131072) break
      count *= 2
    }
    count = Math.max(1, Math.min(1 << 20, Math.round(count * (quick ? 5 : 14) / time)))
    run(fn, input, options, count)
    rows.push({ name, count, samples: [] })
  }
  const active = rows.filter(row => row.samples)
  for (let i = 0; i < rounds; i++) {
    const offset = i % active.length
    for (const row of active.slice(offset).concat(active.slice(0, offset))) {
      const ms = run(implementations[row.name], input, options, row.count)
      row.samples.push(Math.round(ms * 1e7 / row.count) / 10)
    }
  }
  for (const row of active) row.ns = row.samples.toSorted((a, b) => a - b)[rounds >> 1]
  const sorted = active.toSorted((a, b) => a.ns - b.ns)
  const rival = sorted.find(x => x.name !== 'fit-filename')
  const ratio = rival.ns / rows[0].ns
  console.log(id, rows[0].ns, 'vs', rival.ns, rival.name, ratio.toFixed(3) + 'x')
  report.push({ id, rows, ratio })
}
mkdirSync('artifacts', { recursive: true })
const file = 'artifacts/' + (quick ? 'quick-' : 'results-') + process.platform + '-' + process.versions.node.split('.')[0] + '.json'
writeFileSync(file, JSON.stringify({
  node: process.version, v8: process.versions.v8, cpu: cpus()[0].model.trim(),
  platform: process.platform, arch: process.arch, checksum, rounds, report
}, null, 2) + '\n')
