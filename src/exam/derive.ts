// Everything the UI shows that can be calculated from the Exam lives here.
import type { Exam, IdItem, MatchItem, Test } from './types'

export const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

const ROMAN_STEPS: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
]

/** 1 → "I", 4 → "IV". */
export function toRoman(n: number): string {
  let rest = n
  let out = ''
  for (const [value, symbol] of ROMAN_STEPS) {
    while (rest >= value) {
      out += symbol
      rest -= value
    }
  }
  return out
}

/** Roman numeral of the test at `index` (0-based). */
export function testNumeral(index: number): string {
  return toRoman(index + 1)
}

export function pluralize(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** `pointsPerItem × items`; Enumeration is `Σ count × pointsPerItem`. */
export function testPoints(test: Test): number {
  const per = test.pointsPerItem
  if (test.type === 'enum') {
    return test.items.reduce((sum, it) => sum + (it.kind === 'enum' ? it.count : 1), 0) * per
  }
  return test.items.length * per
}

export function examPoints(exam: Exam): number {
  return exam.tests.reduce((sum, t) => sum + testPoints(t), 0)
}

export function examItemCount(exam: Exam): number {
  return exam.tests.reduce((sum, t) => sum + t.items.length, 0)
}

/** Number of the first item of each test: 1 each, or running when numbering is continuous. */
export function startNumbers(exam: Exam): number[] {
  let next = 1
  return exam.tests.map((t) => {
    const start = exam.settings.continuousNumbering ? next : 1
    next += t.items.length
    return start
  })
}

/** Word box for Identification: the answers, sorted, duplicates removed. */
export function wordBox(items: IdItem[]): string[] {
  const unique = new Set(items.map((it) => it.answer.trim()).filter(Boolean))
  return [...unique].sort((a, b) => a.localeCompare(b))
}

/** mulberry32 — a tiny seeded PRNG, so the shuffle below is repeatable. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MATCH_SEED = 0x5eed

export interface MatchColumnB {
  /** One entry per Column B row, in print order. */
  entries: string[]
  /** `keyLetter[i]` is the Column B letter (A, B, …) of item `i`'s match. */
  keyLetters: string[]
}

/**
 * Column B for a Matching test. The order is shuffled with a fixed seed so it
 * stays stable between renders, saves and exports — the printed key can never
 * disagree with the printed test. Decoys (`extras`) are shuffled in too.
 */
export function matchColumnB(items: MatchItem[], extras: string[] = []): MatchColumnB {
  const all = [...items.map((it) => it.match.trim()), ...extras]
  const n = all.length
  const random = seededRandom(MATCH_SEED + n)
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  // A "shuffle" that leaves everything in place would look unshuffled.
  if (n > 1 && order.every((v, i) => v === i)) order.push(order.shift()!)

  const keyLetters: string[] = []
  order.forEach((source, pos) => {
    if (source < items.length) keyLetters[source] = LETTERS[pos].toUpperCase()
  })
  return { entries: order.map((source) => all[source]), keyLetters }
}
