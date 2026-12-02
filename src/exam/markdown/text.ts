// Escaping for the Papel Markdown format (CLAUDE.md §6).
//
// Exam text is written with standard Markdown backslash escapes, so the file
// reads correctly in any Markdown viewer and parses back to exactly the same
// text. Only what could be mistaken for the file's own structure is escaped:
//   \ itself, <u> tags, [ ] / [x] checkboxes, and at the start of a line:
//   "1." numbering, - * + > # markers and "Answer:"-style keys.

const ASCII_PUNCTUATION = /[!-/:-@[-`{-~]/

/** Escapes the characters that mean something inside a line of exam text. */
export function escapeInline(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/<(?=\/?u>)/gi, '\\<')
    .replace(/\[(?=[ xX]\])/g, '\\[')
}

/** Also protects what would start a list item, quote, heading or field if it began a line. */
function escapeLineStart(line: string): string {
  return line
    .replace(/^(\d+)([.)])/, '$1\\$2')
    .replace(/^([-*+>#])/, '\\$1')
    .replace(/^(answer|match|extra|rubric|underlined)(\s*):/i, '$1$2\\:')
}

/**
 * A question or other multi-line text, ready to write. Lines are trimmed
 * (indentation is not content) and blank lines between paragraphs are kept.
 */
export function escapeBlock(text: string): string {
  return text
    .trim()
    .split(/\r\n|\r|\n/)
    .map((line) => escapeLineStart(escapeInline(line.trim())))
    .join('\n')
}

/** Text that must stay on one line (a choice, an answer…): line breaks become spaces. */
export function escapeValue(text: string): string {
  return escapeInline(text.replace(/\s*[\r\n]+\s*/g, ' ').trim())
}

/** Reverses the escaping: a backslash before punctuation disappears; any other backslash stays. */
export function unescape(raw: string): string {
  let out = ''
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length && ASCII_PUNCTUATION.test(raw[i + 1])) {
      out += raw[i + 1]
      i++
    } else {
      out += raw[i]
    }
  }
  return out
}

/** Splits on `separator` wherever it is not escaped. The pieces keep their escapes. */
export function splitUnescaped(raw: string, separator: string): string[] {
  const parts: string[] = []
  let current = ''
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      current += raw[i] + raw[i + 1]
      i++
    } else if (raw[i] === separator) {
      parts.push(current)
      current = ''
    } else {
      current += raw[i]
    }
  }
  parts.push(current)
  return parts
}

/** `Key: value`, without a trailing space when there is no value. `escapedValue` must already be escaped. */
export function fieldLine(key: string, escapedValue: string): string {
  return escapedValue ? `${key}: ${escapedValue}` : `${key}:`
}
