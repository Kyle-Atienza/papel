// Data model — CLAUDE.md §5. One source of truth: the editor, preview and
// (later) every export read from this object. Derived values (Roman numerals,
// item numbers, points, the word box, Column B order, key letters) are
// calculated in `derive.ts`, never stored here.

export type TestType =
  | 'mc'
  | 'tf'
  | 'mtf'
  | 'id'
  | 'idbox'
  | 'match'
  | 'enum'
  | 'essay'

export type PaperSize = 'short' | 'long' | 'a4'

export interface ExamHeader {
  school: string
  title: string
  subject: string
  term: string
}

/** Page margins in inches. */
export interface PageMargins {
  top: number
  bottom: number
  left: number
  right: number
}

export interface ExamSettings {
  paper: PaperSize
  /** Page setup: how far the text stays from each edge of the paper. */
  margins: PageMargins
  continuousNumbering: boolean
}

export interface McItem {
  kind: 'mc'
  q: string
  choices: string[]
  /** Index into `choices`. */
  answer: number
}
export interface TfItem {
  kind: 'tf'
  q: string
  answer: 'TRUE' | 'FALSE'
}
export interface MtfItem {
  kind: 'mtf'
  q: string
  underlined: string
  /** 'TRUE', or the word that corrects the underlined one. */
  answer: string
}
/** Used by both Identification and Identification with word box. */
export interface IdItem {
  kind: 'id'
  q: string
  answer: string
}
export interface MatchItem {
  kind: 'match'
  q: string
  match: string
}
export interface EnumItem {
  kind: 'enum'
  q: string
  count: number
  /** An array, not a comma-separated string: answers can contain commas. */
  answers: string[]
}
export interface EssayItem {
  kind: 'essay'
  q: string
  rubric?: string
}

export type Item =
  | McItem
  | TfItem
  | MtfItem
  | IdItem
  | MatchItem
  | EnumItem
  | EssayItem

export interface Test {
  id: string
  type: TestType
  directions: string
  /** Essay: points per prompt. */
  pointsPerItem: number
  items: Item[]
  /** Matching decoys (Should have — no UI yet). */
  extras?: string[]
}

export interface Exam {
  version: 1
  header: ExamHeader
  settings: ExamSettings
  tests: Test[]
}
