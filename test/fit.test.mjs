import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fitFilename } from 'fit-filename'
import { cases, reference } from './cases.mjs'

const chars = [
  'a','z','\0','\u007f','\u0080','\u07ff','\u0800','\ud7ff','\ue000','\uffff',
  '\ud800','\udfff','🎯','\u{10000}','\u{10ffff}','文','é','\ufeff','e\u0301','👩🏽‍💻'
]

function compare(stem, options) {
  const expected = reference(stem, options)
  if (expected === null) {
    assert.throws(() => fitFilename(stem, options), RangeError)
    return
  }
  const actual = fitFilename(stem, options)
  assert.equal(actual, expected)
  assert.ok(actual.isWellFormed())
  assert.ok(Buffer.byteLength(actual) + (options.reserveBytes ?? 0) <= (options.maxBytes ?? 255))
}

test('require and import return the same function', () => {
  assert.equal(createRequire(import.meta.url)('fit-filename').fitFilename, fitFilename)
})

test('fixed parts stay intact, even with multiple dots or no extension', () => {
  for (const [, title, options] of cases) compare(title, options)
  assert.equal(fitFilename('.env'), '.env')
  assert.equal(fitFilename('東京の旅', { suffix: '-2.pdf', maxBytes: 15 }), '東京の-2.pdf')
  assert.equal(fitFilename('x'.repeat(244), { suffix: '.pdf', reserveBytes: 9 }), 'x'.repeat(242) + '.pdf')
  assert.equal(fitFilename('abc', { maxBytes: Number.MAX_SAFE_INTEGER }), 'abc')
  assert.equal(fitFilename('Ж' + '文'.repeat(75), { maxBytes: 2 }), 'Ж')
  assert.equal(fitFilename('e\u0301', { maxBytes: 1 }), 'e')
  assert.equal(fitFilename('\ud800abc', { maxBytes: 3 }), '\ufffd')
  assert.equal(fitFilename('ok', Object.freeze({ prefix: '🐈', suffix: '.txt' })), '🐈ok.txt')
})

test('bad budgets, missing titles and malformed fixed parts are rejected', () => {
  for (const n of [null, '', -1, 0.1, NaN, Infinity, 2 ** 53, true, 3n]) {
    assert.throws(() => fitFilename('x', { maxBytes: n }), RangeError)
    assert.throws(() => fitFilename('x', { reserveBytes: n }), RangeError)
  }
  for (const options of [{ maxBytes: 0 }, { reserveBytes: 255 }, { suffix: '.zip', maxBytes: 4 },
    { suffix: '\ud800' }, { prefix: 'x'.repeat(40) + '\udfff' }, { prefix: '\ud800', suffix: '\udfff' }]) {
    assert.throws(() => fitFilename('x', options), RangeError)
  }
  for (const value of [null, 1, [], {}, false, new String('x')]) {
    assert.throws(() => fitFilename(value), TypeError)
    assert.throws(() => fitFilename('a', { prefix: value }), TypeError)
    assert.throws(() => fitFilename('a', { suffix: value }), TypeError)
  }
  assert.throws(() => fitFilename(''), RangeError)
  assert.throws(() => fitFilename('🎯', { maxBytes: 3 }), RangeError)
  assert.throws(() => fitFilename('x', null), TypeError)
})

test('6,400 UTF-8 boundaries, including pairs formed across a join', () => {
  for (const a of chars) for (const b of chars) {
    for (let maxBytes = 1; maxBytes <= 16; maxBytes++) compare(a + b, { maxBytes })
  }
})

test('50,000 seeded comparisons with a scalar reference', () => {
  let seed = 0x9ca2740
  function next(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed / 4294967296 * n)
  }
  const pick = () => chars[next(chars.length)]
  for (let i = 0; i < 50000; i++) {
    let title = ''
    for (let size = next(i < 25000 ? 120 : 540); size; size--) {
      title += next(2) ? pick() : String.fromCharCode(next(65536))
    }
    const maxBytes = next(i < 25000 ? 330 : 1200) + 1
    compare(title, {
      maxBytes, prefix: pick().toWellFormed(), suffix: pick().toWellFormed() + '.zip', reserveBytes: next(18)
    })
  }
})

test('very long inputs, small filesystems, BOM and view boundaries', () => {
  for (const text of ['\ufeffabc','a','火','\ud800','🎯','é','a'.repeat(180)+'👨‍👨‍👧‍👦']) {
    const title = text.repeat(6000)
    for (const maxBytes of [1,2,3,4,7,128,255,360,511,512,513,6000]) compare(title, { maxBytes })
  }
  for (const maxBytes of [143,255,256,512,600,65536]) {
    for (const c of chars) compare('a'.repeat(maxBytes - 2) + c + 'tail', { maxBytes })
  }
})

test('fixed parts can exceed the cache capacity and the budget can change', () => {
  const title = '東文朝星'.repeat(100)
  for (const prefix of ['a'.repeat(511), 'a'.repeat(512), '文'.repeat(171), '🌍'.repeat(128)]) {
    const suffix = '_2.zip'
    const fixed = Buffer.byteLength(prefix + suffix)
    for (const extra of [50, 3, 0, 40, 2, 4]) compare(title, { prefix, suffix, maxBytes: fixed + extra })
  }
  for (const extra of [4, 3, 50, 513, 15, 16, 512]) {
    const stem = 'x'.repeat(extra - 1) + '🍋' + 'y'.repeat(1600)
    compare(stem, { maxBytes: extra })
  }
})

test('changed or reentrant options take effect immediately', () => {
  const opts = { prefix: '1', suffix: '.txt', maxBytes: 12 }
  for (const prefix of ['a','🍋','a','文','']) {
    opts.prefix = prefix
    compare('very long title', opts)
  }
  compare('b'.repeat(400), { get prefix() { fitFilename('x', opts); return 'é-' } })
})

test('rotating fixed parts never reuse a stale byte count or retain an invalid value', () => {
  const title = '文🎯'.repeat(100)
  const opts = { prefix: '', suffix: '.txt', maxBytes: 255, reserveBytes: 0 }
  for (let i = 0; i < 1024; i++) {
    // All four prefixes have the same number of UTF-16 units.
    opts.prefix = ['a_', 'é_', '文_', '🌍'][i & 3] + String(i).padStart(36, '0')
    opts.suffix = ' (' + (i + 2) + ').mkv'
    opts.reserveBytes = i % 11
    compare(title, opts)
    compare(title, opts)
    if (i % 7 === 0) {
      for (const part of ['prefix', 'suffix']) {
        assert.throws(() => fitFilename(title, { ...opts, [part]: 'a'.repeat(37) + '\ud800' }), RangeError)
      }
    }
  }

  for (let i = 0; i < 270; i++) compare(title, opts)
  const size = Buffer.byteLength(opts.prefix + opts.suffix) + opts.reserveBytes
  for (const extra of [0, 3, 5, 6, 7, 42]) compare(title, { ...opts, maxBytes: size + extra })
})
