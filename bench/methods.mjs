import { fitFilename } from 'fit-filename'
import { fitFilename as previous } from 'fit-filename-previous'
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

export const implementations = {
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
  '@arraypress/files': whole((s, maxBytes) => arraypress(s, { maxBytes })),
  '0.1.0': previous
}
