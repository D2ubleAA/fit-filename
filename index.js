const encoder = new TextEncoder()
const measure = globalThis.Buffer?.byteLength

// Older Node releases measure a bounded ASCII slice faster than they
// encode it. They never need the extra 512-byte buffer.
const scratch = new Uint8Array(parseInt(globalThis.process?.versions?.node) < 24 ? 0 : 512)
let view = scratch

function bytes(text) {
  // Equal UTF-8 and UTF-16 lengths imply ASCII, so no surrogate check is needed.
  const n = measure ? measure(text) : encoder.encode(text).length
  return n === text.length || text.isWellFormed() ? n : Infinity
}

// The common download case has more code units than the entire byte budget.
// Keep one bounded destination and reuse its view for equal limits.
function cut(text, left) {
  // Each UTF-16 unit needs at least one byte. A pair straddling this
  // boundary cannot fit, even if every preceding character is ASCII.
  if (left > scratch.length) text = text.slice(0, left)
  let end = 0

  if (text.length > left) {
    if (view.length !== left) view = scratch.subarray(0, left)
    const result = encoder.encodeInto(text, view)
    end = result.read
    if (end === left) return text.slice(0, end)
    left -= result.written
    // Some encoders stop early. Inspect any remaining capacity below.
    text = text.slice(0, end + left).toWellFormed()
  } else if (measure && text.charCodeAt(text.length - 1) < 2048) {
    // When the whole title nearly fits, counting once and walking back is cheaper.
    left -= measure(text)
    text = text.toWellFormed()
    end = text.length
    while (left < 0) {
      const c = text.charCodeAt(--end)
      if ((c & 0xfc00) === 0xdc00) {
        left += 4
        end--
      } else {
        left += 1 + (c >= 128) + (c >= 2048)
      }
    }
    return text.slice(0, end)
  }

  // A shared high bit proves all four units cost at least three bytes.
  // The OR check excludes surrogates. Fall back if either test is inconclusive.
  while (left >= 12 && end + 3 < text.length) {
    const a = text.charCodeAt(end), b = text.charCodeAt(end + 1)
    const c = text.charCodeAt(end + 2), d = text.charCodeAt(end + 3)
    if ((a | b | c | d) < 0xd800 && (a & b & c & d) >= 2048) {
      left -= 12
      end += 4
    } else if (a < 0xd800) {
      left -= 1 + (a >= 128) + (a >= 2048)
      end++
    } else break
  }
  for (; end < text.length; end++) {
    const c = text.codePointAt(end)
    if (c > 65535) {
      left -= 4
      if (left < 0) break
      end++
    } else {
      left -= 1 + (c >= 128) + (c >= 2048)
      if (left < 0) break
      // codePointAt only returns a surrogate for an unpaired code unit.
      if ((c & 0xf800) === 0xd800) text = text.toWellFormed()
    }
  }
  return text.slice(0, end)
}

// After a hit, keep reusing the same pair. On a stream of misses, try
// saving only one pair in 128 so rotating IDs rarely need to be copied.
let before, after, fixed, skip = 1

export function fitFilename(stem, { prefix = '', suffix = '', maxBytes = 255, reserveBytes = 0 } = {}) {
  if (typeof stem !== 'string' || typeof prefix !== 'string' || typeof suffix !== 'string')
    throw new TypeError('Expected string')
  let left = Number.isSafeInteger(maxBytes) && Number.isSafeInteger(reserveBytes) && reserveBytes >= 0
    ? maxBytes - reserveBytes : 0
  if (skip || prefix !== before || suffix !== after) {
    const size = prefix.length + suffix.length < left ? bytes(prefix) + bytes(suffix) : Infinity
    skip = (skip - 1) & 127
    if (!skip && size <= 512) {
      // Copy both parts so a sliced ID cannot pin its entire source string.
      before = prefix.split('').join('')
      after = suffix.split('').join('')
      fixed = size
    }
    left -= size
  } else left -= fixed

  // Even a lone surrogate needs at most three bytes per UTF-16 unit.
  const title = stem.length * 3 <= left ? stem.toWellFormed() : left > 0 && cut(stem, left)
  if (!title) throw new RangeError('Cannot fit name')
  // Detach small results from much larger inputs for the same reason.
  const name = prefix + title + suffix
  return stem.length > 4096 && title.length * 4 < stem.length ? (' ' + name).slice(1) : name
}
