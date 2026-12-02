import { isMap, isScalar, parseDocument } from 'yaml'
import { toRoman } from '@/exam/derive'
import { DEFAULT_MARGINS, PAPERS, clampMargin } from '@/exam/paper'
import type { ExamHeader, ExamSettings, Item, PageMargins, PaperSize, Test, TestType } from '@/exam/types'
import { createId } from '@/lib/id'
import { PLUGINS } from '@/tests/registry'
import { FORMAT_VERSION } from './serialize'
import { unescape } from './text'
import type { ChoiceLine, FieldLine, ItemBlock, Message, ParseContext, ParseResult } from './types'

// The importer's rules (CLAUDE.md §6.4): forgiving about whitespace and indentation, strict about
// meaning. It never throws and never drops anything silently: whatever it can't use is either kept
// (added to the question) or named in a message with its line number.

const ITEM_START = /^(\d+)[.)](?:\s+(.*))?$/
const CHOICE_LINE = /^[-*+]\s*\[([ xX])\]\s?(.*)$/
const KEY_LINE = /^(answer|match|rubric|underlined)\s*:\s?(.*)$/i
const EXTRA_LINE = /^extra\s*:\s?(.*)$/i
const HEADING = /^(#{1,6})\s+(.*)$/
const QUOTE_LINE = /^>\s?(.*)$/

const snippet = (text: string, max = 48) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

// ---------------------------------------------------------------------------------------------
// Step 1: read the lines into a loose structure (no meaning yet)

interface RawField {
  key: string
  raw: string
  source: string
  line: number
}
interface RawChoice {
  checked: boolean
  raw: string
  source: string
  line: number
}
interface RawItem {
  line: number
  /** Question lines as written (escapes intact), with '' for blank lines. */
  qLines: string[]
  choices: RawChoice[]
  fields: RawField[]
  /** Plain text found after the item's fields or choices. */
  strays: { line: number; text: string }[]
}
interface RawTest {
  line: number
  /** 1-based position among the file's `##` headings: the "II" in "Test II". */
  ordinal: number
  title: string
  attrs: Record<string, string>
  directions: string[]
  /** Lines of plain text between the heading and the first item, which were folded into the directions. */
  strayDirectionLines: number[]
  items: RawItem[]
  extras: { line: number; raw: string }[]
}

function readTests(lines: string[], first: number, report: Reporter): RawTest[] {
  const tests: RawTest[] = []
  let test: RawTest | null = null
  let item: RawItem | null = null
  let blanks = 0
  let ordinal = 0

  for (let index = first; index < lines.length; index++) {
    const line = index + 1
    const written = lines[index].replace(/^\t+/, (tabs) => '    '.repeat(tabs.length))
    const text = written.trim()
    const indent = written.length - written.trimStart().length
    if (!text) {
      blanks++
      continue
    }
    const gap = blanks
    blanks = 0

    const heading = HEADING.exec(text)
    if (heading && indent <= 3) {
      if (heading[1] === '##') {
        ordinal++
        const tag = /\{([^{}]*)\}\s*$/.exec(heading[2])
        const attrs: Record<string, string> = {}
        for (const pair of (tag?.[1] ?? '').matchAll(/([A-Za-z]+)\s*=\s*([^\s}]+)/g)) attrs[pair[1].toLowerCase()] = pair[2]
        test = {
          line,
          ordinal,
          title: (tag ? heading[2].slice(0, tag.index) : heading[2]).trim(),
          attrs,
          directions: [],
          strayDirectionLines: [],
          items: [],
          extras: [],
        }
        tests.push(test)
        item = null
      } else {
        report.warn(line, `The heading “${snippet(text)}” was ignored: a test starts with “## Test I. …”.`)
      }
      continue
    }

    if (!test) {
      report.warn(line, `Text before the first test was ignored: “${snippet(text)}”.`)
      continue
    }

    const start = indent <= 2 ? ITEM_START.exec(text) : null
    if (start) {
      item = { line, qLines: [start[2] ?? ''], choices: [], fields: [], strays: [] }
      test.items.push(item)
      continue
    }

    // `Extra:` belongs to the test, wherever it was written (the spec's rules put it after the list, its example under an item).
    const extra = EXTRA_LINE.exec(text)
    if (extra) {
      test.extras.push({ line, raw: extra[1].trim() })
      continue
    }

    if (!item) {
      const quote = QUOTE_LINE.exec(text)
      if (quote) {
        test.directions.push(quote[1])
      } else {
        test.directions.push(text)
        test.strayDirectionLines.push(line)
      }
      continue
    }

    const choice = CHOICE_LINE.exec(text)
    if (choice) {
      item.choices.push({ checked: choice[1] !== ' ', raw: choice[2].trim(), source: text, line })
      continue
    }
    const field = KEY_LINE.exec(text)
    if (field) {
      item.fields.push({ key: field[1].toLowerCase(), raw: field[2].trim(), source: text, line })
      continue
    }

    // Plain text. Straight after the question it is more of the question (an exported multi-line
    // question looks like this); after the item's fields it is something we don't recognise.
    if (item.choices.length === 0 && item.fields.length === 0) {
      for (let b = 0; b < gap; b++) item.qLines.push('')
      item.qLines.push(text)
    } else {
      item.strays.push({ line, text })
    }
  }
  return tests
}

// ---------------------------------------------------------------------------------------------
// Step 2: give it meaning

interface Reporter {
  error: (line: number, text: string) => void
  warn: (line: number, text: string) => void
}

/** What a test type reads its item from. Anything left unread is returned by `leftovers`. */
class ItemReader implements ItemBlock {
  readonly line: number
  readonly qRaw: string
  readonly q: string
  private readonly raw: RawItem
  private readonly ctx: ParseContext
  private usedFields = new Set<RawField>()
  private choicesTaken = false

  constructor(raw: RawItem, ctx: ParseContext) {
    this.raw = raw
    this.ctx = ctx
    this.line = raw.line
    this.qRaw = raw.qLines.join('\n').trim()
    this.q = unescape(this.qRaw)
  }

  takeChoices = (): ChoiceLine[] => {
    this.choicesTaken = true
    return this.raw.choices.map((c) => ({ checked: c.checked, text: unescape(c.raw), line: c.line }))
  }

  take = (key: string): FieldLine | undefined => {
    const found = this.raw.fields.filter((f) => f.key === key.toLowerCase())
    if (found.length === 0) return undefined
    for (const f of found) this.usedFields.add(f)
    if (found.length > 1) {
      this.ctx.warn(found[1].line, `has more than one “${key[0].toUpperCase()}${key.slice(1)}:” line; only the first one was used.`)
    }
    return { raw: found[0].raw, value: unescape(found[0].raw), line: found[0].line }
  }

  /** Text the test type did not use, in file order. */
  leftovers(): { line: number; text: string }[] {
    return [
      ...this.raw.fields.filter((f) => !this.usedFields.has(f)).map((f) => ({ line: f.line, text: f.source })),
      ...(this.choicesTaken ? [] : this.raw.choices.map((c) => ({ line: c.line, text: c.source }))),
      ...this.raw.strays,
    ]
      .sort((a, b) => a.line - b.line)
      .map((l) => ({ line: l.line, text: unescape(l.text) }))
  }
}

const TYPE_GUESSES: [RegExp, TestType][] = [
  [/multiple\s*choice/i, 'mc'],
  [/modified\s+true/i, 'mtf'],
  [/true\s*(or|\/)\s*false/i, 'tf'],
  [/identification.*(box|choices)|(box|choices).*identification/i, 'idbox'],
  [/identification/i, 'id'],
  [/matching/i, 'match'],
  [/enumeration/i, 'enum'],
  [/essay/i, 'essay'],
]

function guessType(title: string): TestType | null {
  return TYPE_GUESSES.find(([pattern]) => pattern.test(title))?.[1] ?? null
}

function isTestType(value: string): value is TestType {
  return Object.hasOwn(PLUGINS, value)
}

function buildTest(raw: RawTest, report: Reporter): Test | null {
  const where = `Test ${toRoman(raw.ordinal)}`

  let type: TestType | null = null
  const tagged = raw.attrs.type?.toLowerCase()
  if (tagged && isTestType(tagged)) {
    type = tagged
  } else {
    type = guessType(raw.title)
    if (type && tagged) {
      report.warn(raw.line, `${where} has the unknown type “${raw.attrs.type}”; it was read as ${PLUGINS[type].label} from its title.`)
    } else if (type) {
      report.warn(raw.line, `${where} has no {type=…} tag; it was read as ${PLUGINS[type].label} from its title.`)
    }
  }
  if (!type) {
    report.error(raw.line, `${where} (“${snippet(raw.title)}”) is not a test type this app knows, so it was skipped.`)
    return null
  }
  const plugin = PLUGINS[type]

  let points = plugin.defaultPointsPerItem
  if (raw.attrs.points !== undefined) {
    if (/^\d+$/.test(raw.attrs.points) && Number(raw.attrs.points) >= 1) {
      points = Number(raw.attrs.points)
    } else {
      report.warn(raw.line, `${where} has the points “${raw.attrs.points}”, which is not a whole number of 1 or more; ${points} was used.`)
    }
  }

  for (const line of raw.strayDirectionLines) {
    report.warn(line, `${where} has text before its first item that is not in a “> …” quote; it was added to the directions.`)
  }
  const directions = raw.directions.map((line) => unescape(line.trim())).join('\n').trim()

  const items: Item[] = raw.items.map((rawItem, i) => {
    const place = `${where} item ${i + 1}`
    const ctx: ParseContext = {
      where: place,
      error: (line, text) => report.error(line, `${place} ${text}`),
      warn: (line, text) => report.warn(line, `${place} ${text}`),
    }
    const reader = new ItemReader(rawItem, ctx)
    let item = plugin.fromMarkdown(reader, ctx)
    // Anything the test type did not understand is kept in the question, so no text is lost.
    const left = reader.leftovers()
    if (left.length > 0) {
      for (const l of left) {
        ctx.warn(l.line, `has a line that doesn’t belong here (“${snippet(l.text)}”); it was added to the question.`)
      }
      item = { ...item, q: [item.q, ...left.map((l) => l.text)].join('\n').trim() }
    }
    return item
  })

  const test: Test = { id: createId(), type, directions, pointsPerItem: points, items }
  if (raw.extras.length > 0) {
    if (plugin.usesExtras) {
      test.extras = raw.extras.map((extra) => unescape(extra.raw))
    } else {
      for (const extra of raw.extras) {
        report.warn(extra.line, `${where} has an “Extra:” line, which only applies to Matching tests; it was ignored.`)
      }
    }
  }
  return test
}

// ---------------------------------------------------------------------------------------------
// The header block

function blankHeader(): ExamHeader {
  return { school: '', title: '', subject: '', term: '' }
}
function defaultSettings(): ExamSettings {
  return { paper: 'short', margins: { ...DEFAULT_MARGINS }, continuousNumbering: false }
}

const HEADER_KEYS = [
  'papel', 'school', 'title', 'subject', 'term', 'paper',
  'margintop', 'marginbottom', 'marginleft', 'marginright', 'continuousnumbering',
]

function readHeader(
  yamlText: string,
  firstLine: number,
  report: Reporter,
): { header: ExamHeader; settings: ExamSettings } {
  const header = blankHeader()
  const settings = defaultSettings()
  const lineAt = (offset: number) => firstLine + (yamlText.slice(0, offset).match(/\n/g)?.length ?? 0)

  const doc = parseDocument(yamlText)
  if (doc.errors.length > 0) {
    for (const e of doc.errors) {
      report.error(firstLine + (e.linePos?.[0].line ?? 1) - 1, `The header could not be read (${e.message.split('\n')[0]}); default settings were used.`)
    }
    return { header, settings }
  }
  const data = doc.toJS() as unknown
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    report.error(firstLine, 'The header block should be a list of “key: value” lines; default settings were used.')
    return { header, settings }
  }

  // Keys are matched without regard to case; remember where each was written for the messages.
  const found = new Map<string, { value: unknown; line: number; name: string }>()
  if (isMap(doc.contents)) {
    for (const pair of doc.contents.items) {
      if (!isScalar(pair.key) || typeof pair.key.value !== 'string') continue
      const name = pair.key.value
      const line = lineAt(pair.key.range?.[0] ?? 0)
      found.set(name.toLowerCase(), { value: (data as Record<string, unknown>)[name], line, name })
    }
  }
  for (const [lower, entry] of found) {
    if (!HEADER_KEYS.includes(lower)) report.warn(entry.line, `The header field “${entry.name}” is not known to this version of Papel and was ignored.`)
  }

  const version = found.get('papel')
  if (!version) {
    report.error(firstLine, `The header has no “papel: ${FORMAT_VERSION}” version line, which is required; version ${FORMAT_VERSION} was assumed.`)
  } else if (typeof version.value !== 'number' || !Number.isInteger(version.value) || version.value < 1) {
    report.error(version.line, `The header’s “papel:” version should be a whole number such as ${FORMAT_VERSION}; version ${FORMAT_VERSION} was assumed.`)
  } else if (version.value > FORMAT_VERSION) {
    report.error(version.line, `This file was made by a newer version of Papel (papel: ${version.value}). It was opened anyway, but some content may not be read correctly.`)
  }

  const text = (key: string): string => {
    const entry = found.get(key)
    if (!entry || entry.value === null || entry.value === undefined) return ''
    if (typeof entry.value === 'string') return entry.value
    if (typeof entry.value === 'number' || typeof entry.value === 'boolean') return String(entry.value)
    report.warn(entry.line, `The header field “${entry.name}” should be text; it was left blank.`)
    return ''
  }
  header.school = text('school')
  header.title = text('title')
  header.subject = text('subject')
  header.term = text('term')

  const paper = found.get('paper')
  if (paper) {
    const value = typeof paper.value === 'string' ? paper.value.trim().toLowerCase() : ''
    if (value in PAPERS) settings.paper = value as PaperSize
    else report.warn(paper.line, `The paper size “${String(paper.value)}” is not short, long or a4; short was used.`)
  }

  const sides: [string, keyof PageMargins][] = [
    ['margintop', 'top'], ['marginbottom', 'bottom'], ['marginleft', 'left'], ['marginright', 'right'],
  ]
  for (const [key, side] of sides) {
    const entry = found.get(key)
    if (!entry) continue
    const inches = typeof entry.value === 'number' ? entry.value : typeof entry.value === 'string' ? Number(entry.value) : NaN
    if (!Number.isFinite(inches)) {
      report.warn(entry.line, `The ${side} margin “${String(entry.value)}” is not a number of inches; ${DEFAULT_MARGINS[side]} was used.`)
    } else {
      settings.margins[side] = clampMargin(inches)
      if (settings.margins[side] !== Math.round(inches * 100) / 100) {
        report.warn(entry.line, `The ${side} margin of ${inches} in is outside the allowed range; ${settings.margins[side]} in was used.`)
      }
    }
  }

  const continuous = found.get('continuousnumbering')
  if (continuous) {
    if (typeof continuous.value === 'boolean') settings.continuousNumbering = continuous.value
    else if (typeof continuous.value === 'string' && /^(true|false)$/i.test(continuous.value)) settings.continuousNumbering = continuous.value.toLowerCase() === 'true'
    else report.warn(continuous.line, `“continuousNumbering” should be true or false; false was used.`)
  }

  return { header, settings }
}

// ---------------------------------------------------------------------------------------------

/** Reads a Papel Markdown file. Never throws: problems come back as messages, sorted by line. */
export function fromMarkdown(source: string): ParseResult {
  const messages: Message[] = []
  const report: Reporter = {
    error: (line, text) => messages.push({ severity: 'error', line, text }),
    warn: (line, text) => messages.push({ severity: 'warning', line, text }),
  }

  const lines = source.replace(/^﻿/, '').split(/\r\n|\r|\n/)
  let first = 0
  while (first < lines.length && lines[first].trim() === '') first++

  if (first >= lines.length) {
    report.error(0, 'The file is empty.')
    return { exam: { version: 1, header: blankHeader(), settings: defaultSettings(), tests: [] }, messages }
  }

  let header = blankHeader()
  let settings = defaultSettings()
  let bodyStart = first

  if (lines[first].trim() === '---') {
    let close = -1
    for (let i = first + 1; i < lines.length; i++) {
      if (/^(---|\.\.\.)\s*$/.test(lines[i])) {
        close = i
        break
      }
    }
    if (close < 0) {
      // Never closed: take everything up to the first test heading as the header.
      report.error(first + 1, 'The header block opened with “---” is never closed with a second “---”.')
      close = lines.findIndex((l, i) => i > first && /^##\s/.test(l))
      if (close < 0) close = lines.length
      bodyStart = close
    } else {
      bodyStart = close + 1
    }
    ;({ header, settings } = readHeader(lines.slice(first + 1, close).join('\n'), first + 2, report))
  } else {
    report.error(first + 1, 'The file has no header block (“---” lines with “papel: 1” between them) at the top; default settings were used.')
  }

  const tests = readTests(lines, bodyStart, report)
    .map((raw) => buildTest(raw, report))
    .filter((test): test is Test => test !== null)

  messages.sort((a, b) => a.line - b.line)
  return { exam: { version: 1, header, settings, tests }, messages }
}
