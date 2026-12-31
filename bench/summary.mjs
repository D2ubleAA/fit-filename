// Each file comes from a fresh Node process. First take the median across
// rounds, then across processes, for each implementation independently.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const median = values => values.toSorted((a, b) => a - b)[values.length >> 1]
const runs = process.argv.slice(2).map(file => JSON.parse(readFileSync(file, 'utf8')))
assert.ok(runs.length % 2, 'Pass an odd number of benchmark result files from the same environment')
const first = runs[0]
for (const run of runs) {
  for (const key of ['node', 'v8', 'platform', 'cpu', 'arch', 'rounds']) assert.equal(run[key], first[key])
  assert.deepEqual(run.report.map(x => x.id), first.report.map(x => x.id))
}
console.log(first.platform, first.node, first.cpu, runs.length, 'runs')
for (const [i, fixture] of first.report.entries()) {
  const eligible = []
  for (const [j, method] of fixture.rows.entries()) {
    const times = []
    for (const run of runs) {
      const row = run.report[i].rows[j]
      assert.equal(row.name, method.name)
      assert.equal(row.mismatch, method.mismatch)
      if (row.mismatch !== undefined) continue
      assert.equal(row.samples.length, first.rounds)
      assert.ok(row.count > 0)
      assert.equal(median(row.samples), row.ns)
      times.push(row.ns)
    }
    if (times.length) eligible.push({ name: method.name, ns: median(times) })
  }
  const [fit, ...others] = eligible
  assert.equal(fit.name, 'fit-filename')
  const previous = others.find(x => x.name === '0.1.0')
  const fastest = others.filter(x => x !== previous).sort((a, b) => a.ns - b.ns)[0]
  console.log(fixture.id, fit.ns, 'vs', fastest.ns, fastest.name, (fastest.ns / fit.ns).toFixed(3) + 'x', previous ? '0.1.0 at ' + previous.ns : '')
}
