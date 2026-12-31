export const cases = [
  ['Short filename', 'Informe anual', { suffix: '.pdf' }],
  ['Plain title', 'a'.repeat(300), {}],
  ['Simple extension', 'z'.repeat(270), { suffix: '.pdf' }],
  ['Chinese title', '文'.repeat(90), { suffix: '.pdf' }],
  ['Exact fit', 'e'.repeat(251), { suffix: '.csv' }],
  ['Counter before extension', '文'.repeat(90), { suffix: ' 1.md' }],
  ['Compound extension', 'P'.repeat(300), { suffix: '-02.tar.gz' }],
  ['Viewport and screenshot metadata', 'スクリーン'.repeat(36), { suffix: ' 7 vw-1920.png', reserveBytes: 11 }],
  ['Image cache', 'b'.repeat(242), { suffix: '_a1b2c3d4.webp', reserveBytes: 5 }],
  ['Upload ID', 'Ж'.repeat(107), { prefix: '1'.repeat(36) + '__', suffix: '.txt' }],
  ['Smaller filesystem limit', '🎬'.repeat(92), { suffix: ' 2.mkv', maxBytes: 143 }],
  ['Temporary download', 'x'.repeat(244), { suffix: '.pdf', reserveBytes: 9 }],
  ['Task title', 'a'.repeat(256), { prefix: 'task-1 - ', suffix: '.md' }],
  ['Emoji', '🌒'.repeat(63), { suffix: '-x.png' }],
  ['Non-ASCII fixed parts', 'カ'.repeat(122), { prefix: 'é-', suffix: '-🎨.txt' }],
  ['Duplicate note', 'é'.repeat(127), { suffix: ' (2).md', reserveBytes: 10 }]
]

// Deliberately simple oracle. Count one Unicode scalar at a time.
export function reference(s, { prefix = '', suffix = '', maxBytes = 255, reserveBytes = 0 } = {}) {
  const size = maxBytes - reserveBytes - Buffer.byteLength(prefix + suffix)
  if (size <= 0) return null
  let str = '', used = 0
  for (const point of s.toWellFormed()) {
    used += Buffer.byteLength(point)
    if (used > size) break
    str += point
  }
  return str ? prefix + str + suffix : null
}
