import { describe, expect, it } from 'vitest'
import { DEFAULT_MARGINS } from '@/exam/paper'
import { sampleExam } from '@/exam/sample'
import type { Exam, Item, Test, TestType } from '@/exam/types'
import { PLUGINS } from '@/tests/registry'
import { fromMarkdown } from './parse'
import { toMarkdown } from './serialize'

// ---------------------------------------------------------------------------------------------
// Round trip: Exam → md → Exam must give the same exam (CLAUDE.md §6.1).
// "Same" ignores what the format treats as insignificant: test ids, spaces around lines, and
// answers hidden beyond an Enumeration's count.

const lines = (s: string) => s.split(/\r\n|\r|\n/).map((l) => l.trim()).join('\n').trim()
const oneLine = (s: string) => s.replace(/\s*[\r\n]+\s*/g, ' ').trim()

function canonicalItem(item: Item): unknown {
  switch (item.kind) {
    case 'mc': return { ...item, q: lines(item.q), choices: item.choices.map(oneLine) }
    case 'tf': return { ...item, q: lines(item.q) }
    case 'mtf': return { ...item, q: lines(item.q), underlined: lines(item.underlined), answer: oneLine(item.answer) }
    case 'id': return { ...item, q: lines(item.q), answer: oneLine(item.answer) }
    case 'match': return { ...item, q: lines(item.q), match: oneLine(item.match) }
    case 'enum': {
      const answers = Array.from({ length: item.count }, (_, i) => oneLine(item.answers[i] ?? ''))
      while (answers.length > 0 && answers[answers.length - 1] === '') answers.pop()
      return { ...item, q: lines(item.q), answers }
    }
    case 'essay': return { kind: 'essay', q: lines(item.q), rubric: item.rubric?.trim() ? oneLine(item.rubric) : undefined }
  }
}

function canonical(exam: Exam): unknown {
  return {
    ...exam,
    tests: exam.tests.map((t) => ({
      type: t.type,
      directions: lines(t.directions),
      pointsPerItem: t.pointsPerItem,
      items: t.items.map(canonicalItem),
      extras: t.extras && t.extras.length > 0 ? t.extras.map(oneLine) : undefined,
    })),
  }
}

function roundTrip(exam: Exam) {
  const md = toMarkdown(exam)
  const result = fromMarkdown(md)
  return { md, ...result }
}

function expectRoundTrip(exam: Exam) {
  const { md, exam: back, messages } = roundTrip(exam)
  expect(messages, `unexpected messages for:\n${md}`).toEqual([])
  expect(canonical(back), `file was:\n${md}`).toEqual(canonical(exam))
}

let id = 0
function test(type: TestType, items: Item[], extra: Partial<Test> = {}): Test {
  return { id: `t${++id}`, type, directions: `Directions for ${type}.`, pointsPerItem: 1, items, ...extra }
}
function exam(tests: Test[], over: Partial<Exam> = {}): Exam {
  return {
    version: 1,
    header: { school: 'S', title: 'T', subject: 'Sub', term: 'Term' },
    settings: { paper: 'short', margins: { ...DEFAULT_MARGINS }, continuousNumbering: false },
    tests,
    ...over,
  }
}

describe('round trip', () => {
  it('the sample exam survives unchanged and without messages', () => {
    expectRoundTrip(sampleExam())
  })

  it('an empty exam and an exam with empty tests', () => {
    expectRoundTrip(exam([]))
    for (const type of Object.keys(PLUGINS) as TestType[]) expectRoundTrip(exam([test(type, [])]))
  })

  it('blank items of every type (a draft exam)', () => {
    for (const type of Object.keys(PLUGINS) as TestType[]) {
      expectRoundTrip(exam([test(type, [PLUGINS[type].blankItem(), PLUGINS[type].blankItem()])]))
    }
  })

  it('header and settings', () => {
    expectRoundTrip(exam([], {
      header: { school: 'San Isidro: Annex #2 — "Main"', title: "O'Brien's Exam", subject: '- Science 6', term: 'S.Y. 2026–2027' },
      settings: { paper: 'a4', margins: { top: 1, bottom: 0.25, left: 1.25, right: 2 }, continuousNumbering: true },
    }))
    expectRoundTrip(exam([], { header: { school: '', title: '2026', subject: 'true', term: 'null' } }))
  })

  it('points per item', () => {
    expectRoundTrip(exam([test('essay', [{ kind: 'essay', q: 'Why?' }], { pointsPerItem: 5 }), test('mc', [], { pointsPerItem: 12 })]))
  })

  it('text that looks like the file’s own structure', () => {
    const nasty = [
      '1. looks like a numbered item',
      '2) so does this',
      '- starts with a dash',
      '* star',
      '+ plus',
      '> quote',
      '# heading',
      '## Test II. Fake {type=tf}',
      '---',
      'Answer: TRUE',
      'answer :  lowercase key',
      'Match: x',
      'Extra: y',
      'Rubric: z',
      'Underlined: w',
      '- [x] a checked choice',
      '- [ ] an unchecked choice',
      'contains [x] and [ ] and [X] inline',
      'backslash \\ and C:\\path\\to\\file and \\\\ double and trailing \\',
      'an <u>underline</u> tag and </u> stray and <U>upper</U>',
      '{type=mc points=3}',
      'ñ ₱ ° – “quotes” ‘single’ …',
      '"double" \'single\' : colon # hash',
    ]
    const items = (kind: Item['kind']): Item[] => nasty.map((q) => {
      switch (kind) {
        case 'mc': return { kind, q, choices: [q, 'b', q, '[x]'], answer: 2 }
        case 'tf': return { kind, q, answer: 'FALSE' }
        case 'mtf': return { kind, q, underlined: q.slice(0, 4), answer: q }
        case 'id': return { kind, q, answer: q }
        case 'match': return { kind, q, match: q }
        case 'enum': return { kind, q, count: 5, answers: [q, 'a; b', `c${String.fromCharCode(92)};d`, `${String.fromCharCode(92)};`, ''] }
        case 'essay': return { kind, q, rubric: q }
      }
    })
    expectRoundTrip(exam([
      test('mc', items('mc')), test('tf', items('tf')), test('mtf', items('mtf')), test('id', items('id')),
      test('idbox', items('id')), test('match', items('match'), { extras: nasty }), test('enum', items('enum')), test('essay', items('essay')),
    ].map((t) => ({ ...t, directions: nasty.join('\n') }))))
  })

  it('multi-line questions and directions, with blank lines between paragraphs', () => {
    expectRoundTrip(exam([
      test('mc', [{ kind: 'mc', q: 'first line\nsecond line\n\nthird after a blank\nAnswer: not a field\n- [x] not a choice', choices: ['a', 'b', 'c', 'd'], answer: 0 }], {
        directions: 'Read.\n\nThen answer.\n> not nested',
      }),
    ]))
  })

  it('Modified True or False: marked word, unmarked word, repeated word, word not in the statement', () => {
    expectRoundTrip(exam([test('mtf', [
      { kind: 'mtf', q: 'The human heart has four chambers.', underlined: 'four', answer: 'TRUE' },
      { kind: 'mtf', q: 'The cat sat on the cat mat.', underlined: 'cat', answer: 'dog' },
      { kind: 'mtf', q: 'No underline here.', underlined: '', answer: 'TRUE' },
      { kind: 'mtf', q: 'The word is missing.', underlined: 'absent', answer: 'x' },
      { kind: 'mtf', q: '', underlined: 'draft', answer: '' },
      { kind: 'mtf', q: 'whole', underlined: 'whole', answer: 'y' },
      { kind: 'mtf', q: 'Spans\nlines here', underlined: 'Spans\nlines', answer: 'z' },
    ])]))
  })

  it('Enumeration: count larger than the answers, answers hidden beyond the count', () => {
    expectRoundTrip(exam([test('enum', [
      { kind: 'enum', q: 'a', count: 5, answers: ['x', 'y'] },
      { kind: 'enum', q: 'b', count: 1, answers: [] },
      { kind: 'enum', q: 'c', count: 3, answers: ['', 'mid', ''] },
      { kind: 'enum', q: 'd', count: 2, answers: ['kept', 'kept too', 'hidden by the count'] },
      { kind: 'enum', q: 'e', count: 10, answers: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
    ])]))
  })

  it('Matching decoys, essay rubric, many choices', () => {
    expectRoundTrip(exam([
      test('match', [{ kind: 'match', q: 'Lungs', match: 'Gas exchange' }], { extras: ['Pumps blood', 'Digests food'] }),
      test('mc', [{ kind: 'mc', q: 'Five?', choices: ['a', 'b', 'c', 'd', 'e'], answer: 4 }, { kind: 'mc', q: 'Empty choices', choices: ['', '', '', ''], answer: 3 }]),
      test('essay', [{ kind: 'essay', q: 'Why?', rubric: 'Content 3, Organization 2' }, { kind: 'essay', q: 'No rubric' }]),
    ]))
  })

  it('writes Windows line endings, tabs and a byte-order mark back in without a fuss', () => {
    const md = toMarkdown(sampleExam())
    const mangled = '\uFEFF' + md.replace(/\n/g, '\r\n').replace(/^ {3}/gm, '\t')
    const { exam: back, messages } = fromMarkdown(mangled)
    expect(messages).toEqual([])
    expect(canonical(back)).toEqual(canonical(sampleExam()))
  })

  it('fuzz: random text built from awkward fragments', () => {
    let seed = 12345
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]
    const TOKENS = ['a', 'Z', 'ñ', '₱', '°', '–', ' ', '  ', '\\', '\\\\', '<u>', '</u>', '<U>', '[x]', '[ ]', '[X]', '1.', '2)', '- ', '* ', '+ ', '> ', '# ', '## ',
      'Answer:', 'Match:', 'Extra:', 'Rubric:', 'Underlined:', 'answer :', '---', ';', ' ; ', '\t', '|', '`', '*', '_', '{type=mc}', '"', "'", ':', '#', '&', '%', 'x', 'word']
    const text = (multiline: boolean) => {
      let s = ''
      for (let n = Math.floor(rand() * 7); n > 0; n--) s += pick(TOKENS) + (multiline && rand() < 0.15 ? pick(['\n', '\n\n', '\n  ']) : '')
      return s
    }
    const types = Object.keys(PLUGINS) as TestType[]
    for (let round = 0; round < 400; round++) {
      const tests = Array.from({ length: Math.floor(rand() * 4) }, () => {
        const type = pick(types)
        const items: Item[] = Array.from({ length: Math.floor(rand() * 4) }, () => {
          const q = text(true)
          switch (PLUGINS[type].blankItem().kind) {
            case 'mc': { const n = 2 + Math.floor(rand() * 4); return { kind: 'mc', q, choices: Array.from({ length: n }, () => text(false)), answer: Math.floor(rand() * n) } }
            case 'tf': return { kind: 'tf', q, answer: pick(['TRUE', 'FALSE'] as const) }
            case 'mtf': return { kind: 'mtf', q, underlined: rand() < 0.6 && q.length > 1 ? q.slice(Math.floor(rand() * q.length / 2), Math.ceil(q.length / 2 + rand() * q.length / 2)) : text(false), answer: text(false) }
            case 'id': return { kind: 'id', q, answer: text(false) }
            case 'match': return { kind: 'match', q, match: text(false) }
            case 'enum': { const count = 1 + Math.floor(rand() * 6); return { kind: 'enum', q, count, answers: Array.from({ length: Math.floor(rand() * 8) }, () => text(false)) } }
            case 'essay': return rand() < 0.5 ? { kind: 'essay', q, rubric: text(false) } : { kind: 'essay', q }
          }
        })
        return test(type, items, {
          directions: text(true),
          pointsPerItem: 1 + Math.floor(rand() * 9),
          extras: type === 'match' && rand() < 0.5 ? Array.from({ length: 1 + Math.floor(rand() * 3) }, () => text(false)) : undefined,
        })
      })
      expectRoundTrip(exam(tests, { header: { school: text(false), title: text(false), subject: text(false), term: text(false) } }))
    }
  })
})
