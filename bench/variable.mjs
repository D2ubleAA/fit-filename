// Keep the original rotating-input workload separate from the fixed batches.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { reference } from '../test/cases.mjs'
import { implementations } from './methods.mjs'

const rounds = 15
const report = []
let checksum = 0
for (const id of ['fixed', 'counter', 'prefix']) {
  const cases = Array.from({ length: 256 }, (_, i) => {
    const prefix = id === 'prefix' ? '01234567-89ab-4cde-8111-' + String(i).padStart(12, '0') + '__' : ''
    const suffix = id === 'prefix' ? '.txt' : ' (' + (id === 'fixed' ? 9 : i + 2) + ').mkv'
    const s = String(i).padStart(3, '0') + 'x'.repeat(248)
    const options = { prefix, suffix, maxBytes: 255, reserveBytes: 0 }
    const expected = prefix + s.slice(0, 255 - prefix.length - suffix.length) + suffix
    assert.equal(reference(s, options), expected)
    return { s, options, expected }
  })

  function time(fn, n) {
    let v = 0
    const t = performance.now()
    for (let i = 0; i < n; i++) {
      const row = cases[i & 255]
      const name = fn(row.s, row.options)
      v += name.length + name.charCodeAt(1) + name.charCodeAt(248)
    }
    const ms = performance.now() - t
    checksum ^= v
    return ms
  }
  const rows = []
  for (const [name, fn] of Object.entries(implementations)) {
    const mismatch = cases.findIndex(row => fn(row.s, row.options) !== row.expected)
    if (mismatch >= 0) {
      assert.ok(name !== 'fit-filename' && name !== '0.1.0', 'Incorrect output for ' + id)
      rows.push({ name, mismatch })
      continue
    }
    let n = 256
    while (time(fn, n) < 4 && n < 1048576) n *= 2
    const count = Math.max(256, Math.round(n * 12 / time(fn, n) / 256) * 256)
    time(fn, count)
    rows.push({ name, count, samples: [] })
  }
  const active = rows.filter(row => row.samples)
  for (let r = 0; r < rounds; r++) {
    for (let j = 0; j < active.length; j++) {
      const t = active[(j + r) % active.length]
      t.samples.push(Math.round(time(implementations[t.name], t.count) * 1e7 / t.count) / 10)
    }
  }
  for (const t of active) t.ns = t.samples.toSorted((a, b) => a - b)[rounds >> 1]
  const rival = active.filter(t => t.name !== 'fit-filename' && t.name !== '0.1.0').sort((a, b) => a.ns - b.ns)[0]
  const ratio = rival.ns / rows[0].ns
  console.log(id, rows[0].ns, 'vs', rival.ns, rival.name, ratio.toFixed(3) + 'x', 'previous', rows.at(-1).ns)
  report.push({ id, rows, ratio })
}
mkdirSync('artifacts', { recursive: true })
const file = 'artifacts/variable-' + process.platform + '-' + process.versions.node.split('.')[0] + '.json'
writeFileSync(file, JSON.stringify({
  node: process.version, v8: process.versions.v8, cpu: cpus()[0].model.trim(),
  platform: process.platform, arch: process.arch, checksum, rounds, report
}, null, 2) + '\n')
