import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { chromium, firefox, webkit } from 'playwright'
import { cases, reference } from '../test/cases.mjs'

const [file] = buildSync({
  entryPoints: ['index.js'], format: 'esm', bundle: true,
  minify: true, platform: 'browser', target: 'es2024', write: false
}).outputFiles
const src = 'data:text/javascript;base64,' + Buffer.from(file.contents).toString('base64')
const fixtures = cases.map(([, title, options]) => [title, options, reference(title, options)])
for (let i = 0; i < 512; i++) {
  const title = 'x'.repeat(i % 40) + '🎯文'.repeat(80)
  const prefix = ['a_', 'é_', '文_', '🌍'][i & 3] + String(i).padStart(36, '0')
  const options = { prefix, suffix: ' (' + (i + 2) + ').mkv', reserveBytes: i % 11 }
  fixtures.push([title, options, reference(title, options)])
}
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage()
    const result = await page.evaluate(async ({ src, fixtures }) => {
      const { fitFilename } = await import(src)
      const encoder = new TextEncoder()
      for (const [title, options, expected] of fixtures) {
        if (fitFilename(title, options) !== expected) throw Error('Fixture mismatch')
      }
      let count = 0
      for (const text of ['a','🍋','π','文','e\u0301','\udfff','👩🏽‍💻','Ж','\ufeff']) {
        const input = ('a' + text).repeat(600)
        const valid = input.toWellFormed()
        let bytes = 0, expected = ''
        const iter = valid[Symbol.iterator]()
        let ch = iter.next().value
        for (let limit = 1; limit <= 640; limit++) {
          while (bytes + encoder.encode(ch).length <= limit) {
            bytes += encoder.encode(ch).length
            expected += ch
            ch = iter.next().value
          }
          if (fitFilename(input, { maxBytes: limit + 6, suffix: 'é.txt' }) !== expected + 'é.txt')
            throw Error('Boundary mismatch at ' + limit)
          count++
        }
      }
      return { count, buffer: typeof globalThis.Buffer }
    }, { src, fixtures })
    assert.equal(result.buffer, 'undefined')
    console.log(engine.name(), browser.version(), fixtures.length + result.count, 'cases passed')
  } finally {
    await browser.close()
  }
}
