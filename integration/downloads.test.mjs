import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import download from '@xhmikosr/downloader'
import Downloader from 'nodejs-file-downloader'
import { fitFilename } from 'fit-filename'

const payload = Buffer.from('local fixture\n文🎯\n')
const linux = process.platform === 'linux'

async function transfer(header, save, expected, existing) {
  const parent = resolve(tmpdir())
  const dir = await mkdtemp(join(parent, 'fit-'))
  const server = createServer((req, res) => {
    res.writeHead(200, {
      'Content-Disposition': 'attachment; ' + header,
      'Content-Type': 'application/octet-stream',
      'Content-Length': payload.length
    })
    res.end(payload)
  })
  try {
    if (existing) await writeFile(join(dir, existing), 'original')
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    await save('http://127.0.0.1:' + server.address().port, dir)
    if (existing) assert.equal(await readFile(join(dir, existing), 'utf8'), 'original')
    const files = existing ? [existing, expected] : [expected]
    assert.deepEqual((await readdir(dir)).sort(), files.sort())
    assert.deepEqual(await readFile(join(dir, expected)), payload)
  } finally {
    server.close()
    server.closeAllConnections()
    if (dirname(dir) !== parent) throw Error('Unexpected temporary directory')
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}

// The downloader stages foo.pdf as foo.pdf.download before the rename.
test('nodejs-file-downloader leaves room for .download', async t => {
  for (const length of [241, 242, 243, 244]) {
    const name = 'x'.repeat(length) + '.pdf'
    const expected = 'x'.repeat(Math.min(242, length)) + '.pdf'
    const run = fit => transfer('filename="' + name + '"', async (url, directory) => {
      const job = new Downloader({
        url, directory, cloneFiles: false, maxAttempts: 1,
        onBeforeSave(value) {
          assert.equal(value, name)
          if (!fit) return value
          return fitFilename(value.slice(0, -4), { suffix: '.pdf', reserveBytes: 9 })
        }
      })
      const result = await job.download()
      assert.equal(result.downloadStatus, 'COMPLETE')
    }, fit ? expected : name)

    if (linux && length > 242) {
      // The client may report the cleanup error instead of the failed open.
      await assert.rejects(run(false), e => {
        t.diagnostic('original ' + (length + 13) + ' B temporary name: ' + e.code)
        return ['ENAMETOOLONG', 'ENOENT'].includes(e.code) && e.path?.endsWith('.download')
      })
    } else if (length <= 242) await run(false)
    await run(true)
    assert.ok(Buffer.byteLength(expected + '.download') <= 255)
  }
})

test('nodejs-file-downloader preserves the copy number and the original file', async () => {
  const title = 'x'.repeat(242)
  const original = title + '.pdf'
  const expected = 'x'.repeat(240) + '_2.pdf'
  let numbered
  await transfer('filename="' + original + '"', async (url, directory) => {
    const job = new Downloader({
      url, directory, cloneFiles: true, maxAttempts: 1,
      onBeforeSave(value) {
        numbered = value
        return fitFilename(title, { suffix: value.slice(title.length), reserveBytes: 9 })
      }
    })
    assert.equal((await job.download()).downloadStatus, 'COMPLETE')
  }, expected, original)
  assert.equal(numbered, title + '_2.pdf')
  assert.equal(Buffer.byteLength(expected + '.download'), 255)
})

test('@xhmikosr/downloader saves a UTF-8 name supplied via filename*', async t => {
  for (const count of [80, 83, 84, 90]) {
    const title = '文'.repeat(count)
    const name = title + '.txt'
    const header = "filename*=UTF-8''" + encodeURIComponent(name)
    const raw = transfer(header, (url, dir) => download(url, dir), name)
    if (linux && count >= 84) {
      await assert.rejects(raw, e => {
        t.diagnostic('original ' + Buffer.byteLength(name) + ' B name: ' + e.code)
        return e.code === 'ENAMETOOLONG' && e.path?.endsWith(name)
      })
    } else if (count < 84 || process.platform === 'win32') {
      await raw
    } else {
      await raw.catch(e => { if (e.code !== 'ENAMETOOLONG') throw e })
    }
    const filename = fitFilename(title, { suffix: '.txt' })
    assert.equal(filename, '文'.repeat(Math.min(83, count)) + '.txt')
    await transfer(header, (url, dir) => download(url, dir, { filename }), filename)
  }
})
