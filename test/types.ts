import { fitFilename, type FitFilenameOptions } from 'fit-filename'

const options: FitFilenameOptions = { prefix: 'item-', suffix: '.txt', reserveBytes: 9 }
const filename: string = fitFilename('résumé', options)
fitFilename(filename)
fitFilename(filename, { maxBytes: 143 })
// @ts-expect-error Limits are numbers
fitFilename('a', { maxBytes: '255' })
// @ts-expect-error The suffix includes its own punctuation
fitFilename('a', { extension: 'png' })
// @ts-expect-error A title is required
fitFilename()
