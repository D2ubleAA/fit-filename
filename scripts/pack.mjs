import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { buildSync } from 'esbuild'

const cli = process.env.npm_execpath
if (!cli) throw Error('Run npm run test:pack')
const registry = process.argv.includes('--registry')
const npm = (cwd, ...args) => execFileSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
mkdirSync('artifacts', { recursive: true })
const [packed] = JSON.parse(npm('.', 'pack', '--json', '--ignore-scripts', '--pack-destination=artifacts'))
const files = ['LICENSE', 'README.md', 'index.d.ts', 'index.js', 'package.json']
assert.deepEqual(packed.files.map(f => f.path).sort(), files)
const target = registry ? packed.name + '@' + packed.version : resolve('artifacts', packed.filename)
const consumer = mkdtempSync(join(tmpdir(), 'fit-filename-'))
try {
  writeFileSync(join(consumer, 'package.json'), '{"private":true,"type":"module"}')
  npm(consumer, 'install', registry ? '--prefer-online' : '--offline', '--ignore-scripts', '--no-fund', '--no-audit', target)
  const root = join(consumer, 'node_modules', packed.name)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json')))
  assert.equal(manifest.license, 'ISC')
  for (const key of ['dependencies', 'peerDependencies', 'optionalDependencies', 'bundledDependencies', 'bundleDependencies'])
    assert.equal(Object.keys(manifest[key] ?? {}).length, 0)
  assert.deepEqual(readdirSync(join(consumer, 'node_modules')).filter(f => !f.startsWith('.')), [packed.name])
  assert.deepEqual(readdirSync(root).sort(), files)
  for (const file of files) assert.deepEqual(readFileSync(file), readFileSync(join(root, file)))
  const installed = JSON.parse(readFileSync(join(consumer, 'package-lock.json'))).packages['node_modules/' + packed.name]
  assert.equal(installed.integrity, packed.integrity)
  for (const file of ['fit.test.mjs', 'cases.mjs', 'types.ts']) copyFileSync('test/' + file, join(consumer, file))
  execFileSync(process.execPath, ['--test', 'fit.test.mjs'], { cwd: consumer, stdio: 'inherit' })
  const tsconfig = JSON.parse(readFileSync('tsconfig.json'))
  tsconfig.include = ['types.ts']
  writeFileSync(join(consumer, 'tsconfig.json'), JSON.stringify(tsconfig))
  execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '-p', consumer], { stdio: 'inherit' })
  const [js] = buildSync({
    entryPoints: [join(root, 'index.js')], format: 'esm', bundle: true,
    minify: true, platform: 'browser', target: 'es2024', write: false
  }).outputFiles
  const size = { min: js.contents.length, gzip: gzipSync(js.contents, { level: 9 }).length, tar: packed.size }
  console.log(target, size, installed.integrity)
  // The bounded-slice path for older Node versions adds 39 compressed bytes.
  assert.ok(size.gzip <= 850, 'Browser bundle exceeds its byte budget')
  if (process.argv.includes('--downloads')) {
    const clients = ['nodejs-file-downloader', '@xhmikosr/downloader'].map(name => name + '@' + manifest.devDependencies[name])
    npm(consumer, 'install', '--ignore-scripts', '--no-fund', '--no-audit', '--save-dev', ...clients)
    copyFileSync('integration/downloads.test.mjs', join(consumer, 'downloads.test.mjs'))
    execFileSync(process.execPath, ['--test', 'downloads.test.mjs'], { cwd: consumer, stdio: 'inherit' })
  }
} finally {
  if (dirname(consumer) !== resolve(tmpdir())) throw Error('Unexpected temporary directory')
  rmSync(consumer, { recursive: true, force: true, maxRetries: 3 })
}
