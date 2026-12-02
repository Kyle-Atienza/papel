// Types shared by the Markdown writer, the parser and the test-type plugins.
import type { Exam } from '@/exam/types'

/** One thing the importer wants the teacher to know about. `line` is 1-based; 0 means the whole file. */
export interface Message {
  /** `error`: something could not be read as written and was filled in or skipped. `warning`: read with a guess, or harmless. */
  severity: 'error' | 'warning'
  line: number
  text: string
}

/** A `Key: value` line found under an item. */
export interface FieldLine {
  /** The value as written (escapes intact), for fields that need their own splitting. */
  raw: string
  /** The value with escapes removed and whitespace trimmed. */
  value: string
  line: number
}

/** A `- [ ]` / `- [x]` line found under an item. */
export interface ChoiceLine {
  checked: boolean
  text: string
  line: number
}

/**
 * What the parser found under one numbered item. A test type's `fromMarkdown`
 * reads what it understands from here; anything it leaves alone is kept in the
 * question text and reported, so nothing is dropped silently.
 */
export interface ItemBlock {
  /** Line of the item's number. */
  line: number
  /** The question with escapes removed; several lines are joined with a line break. */
  q: string
  /** The question as written, escapes intact (Modified True or False reads its `<u>` tags from this). */
  qRaw: string
  /** The `- [ ]` / `- [x]` lines, in order. Calling this marks them as understood. */
  takeChoices: () => ChoiceLine[]
  /** The first `Key:` line (case-insensitive), marked as understood. Extra lines with the same key are reported. */
  take: (key: string) => FieldLine | undefined
}

export interface ParseContext {
  /** Where we are, for messages: "Test II item 3". */
  where: string
  /** Report something. `text` continues the sentence after `where`: "has no Answer line". */
  error: (line: number, text: string) => void
  warn: (line: number, text: string) => void
}

export interface ParseResult {
  exam: Exam
  messages: Message[]
}
