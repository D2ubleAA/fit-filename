/** Byte limits apply to one UTF-8 encoded filename including its fixed parts. */
export interface FitFilenameOptions {
  /** Text before the title, for example an upload ID. */
  readonly prefix?: string
  /** Text after the title, including any dot, extension or copy number. */
  readonly suffix?: string
  /** Byte limit for the complete component. Defaults to 255. */
  readonly maxBytes?: number
  /** Bytes to keep free for a later addition. Defaults to zero. */
  readonly reserveBytes?: number
}

/**
 * Keep the longest nonempty prefix of the title that fits between the fixed parts.
 * The cut preserves Unicode code points. A grapheme can contain multiple code points.
 * Validate the name separately before writing a file.
 * @throws RangeError for invalid limits, malformed fixed parts or insufficient space.
 * @throws TypeError for invalid input types.
 */
export function fitFilename(stem: string, options?: FitFilenameOptions): string
