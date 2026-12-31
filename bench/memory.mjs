// Keep only the outputs alive. Run each strategy in a separate process.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fitFilename } from 'fit-filename'

const mode = process.argv[2]
if (!mode) {
  const results = []
  for (const method of ['control', 'slice', 'encodeInto', 'fit-filename']) {
    const samples = []
    for (let i = 0; i < 3; i++) {
      const child = spawnSync(process.execPath, ['--expose-gc', import.meta.filename, method], { encoding: 'utf8' })
      if (child.status !== 0) throw Error(child.stderr)
      const result = JSON.parse(child.stdout)
      results.push(result)
      samples.push(result.heap)
    }
    console.log(method, samples, 'median', samples.toSorted((a, b) => a - b)[1])
  }
  mkdirSync('artifacts', { recursive: true })
  const file = 'artifacts/memory-' + process.platform + '-' + process.versions.node.split('.')[0] + '.json'
  writeFileSync(file, JSON.stringify({ node: process.version, platform: process.platform, results }, null, 2) + '\n')
} else {
  const buf = Buffer.alloc(262144, 97)
  const encoder = new TextEncoder()
  const scratch = new Uint8Array(251)
  const names = []
  function one(i) {
    buf.writeUInt32BE(i + 0x41414141)
    const input = buf.toString('latin1')
    if (mode === 'fit-filename') return fitFilename(input, { suffix: '.txt' })
    if (mode === 'encodeInto') return input.slice(0, encoder.encodeInto(input, scratch).read) + '.txt'
    if (mode === 'slice') return input.slice(0, 251) + '.txt'
    return buf.toString('latin1', 0, 251) + '.txt'
  }
  for (let i = 0; i < 16; i++) one(i)
  global.gc()
  const before = process.memoryUsage()
  for (let i = 0; i < 128; i++) names.push(one(i))
  global.gc()
  const after = process.memoryUsage()
  for (let i = 0; i < names.length; i++) {
    buf.writeUInt32BE(i + 0x41414141)
    assert.equal(names[i], buf.toString('latin1', 0, 251) + '.txt')
  }
  console.log(JSON.stringify({
    mode, heap: after.heapUsed - before.heapUsed, rss: after.rss - before.rss,
    external: after.external - before.external
  }))
}
