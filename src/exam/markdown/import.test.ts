import { describe, expect, it } from 'vitest'
import { DEFAULT_MARGINS } from '@/exam/paper'
import type { EnumItem, McItem, MtfItem, TfItem } from '@/exam/types'
import { fromMarkdown } from './parse'

const file = (...lines: string[]) => lines.join('\n')
const HEADER = ['---', 'papel: 1', 'title: T', '---', '']
const msg = (result: ReturnType<typeof fromMarkdown>, text: string) => result.messages.find((m) => m.text.includes(text))

// The example from CLAUDE.md §6.2, word for word.
const SPEC_EXAMPLE = `---
papel: 1
school: San Isidro Elementary School
title: First Quarterly Examination
subject: Science 6
term: S.Y. 2026–2027
paper: long
continuousNumbering: false
---

## Test I. Multiple Choice {type=mc points=1}

> Read each question carefully. Write the letter of the correct answer on the blank.

1. Which part of the plant makes food through photosynthesis?
   - [ ] Roots
   - [ ] Stem
   - [x] Leaves
   - [ ] Flowers

## Test II. True or False {type=tf}

> Write TRUE if the statement is correct and FALSE if it is not.

1. The Sun is a star.
   Answer: TRUE

## Test III. Modified True or False {type=mtf}

> Write TRUE if the statement is correct. If false, write the word that should replace the underlined word.

1. <u>Arteries</u> carry blood back to the heart.
   Answer: Veins

## Test IV. Identification {type=idbox}

> Choose your answer from the box below.

1. The force that pulls objects toward the center of the Earth.
   Answer: Gravity

## Test V. Matching Type {type=match}

> Match Column A with Column B.

1. Lungs
   Match: Exchange of gases
2. Stomach
   Match: Breaks down food
   Extra: Pumps blood

## Test VI. Enumeration {type=enum}

> Enumerate what is being asked.

1. Give the three states of matter.
   Answer: Solid; Liquid; Gas

## Test VII. Essay {type=essay points=5}

> Answer in three to five sentences.

1. Why is it important to protect our forests?
   Rubric: Content 3, Organization 2
`

describe('the example in the spec', () => {
  const result = fromMarkdown(SPEC_EXAMPLE)

  it('opens without a single message', () => {
    expect(result.messages).toEqual([])
  })

  it('reads the header and settings', () => {
    expect(result.exam.header).toEqual({ school: 'San Isidro Elementary School', title: 'First Quarterly Examination', subject: 'Science 6', term: 'S.Y. 2026–2027' })
    expect(result.exam.settings).toEqual({ paper: 'long', margins: DEFAULT_MARGINS, continuousNumbering: false })
  })

  it('reads every test', () => {
    expect(result.exam.tests.map((t) => [t.type, t.pointsPerItem, t.items.length])).toEqual([
      ['mc', 1, 1], ['tf', 1, 1], ['mtf', 1, 1], ['idbox', 1, 1], ['match', 1, 2], ['enum', 1, 1], ['essay', 5, 1],
    ])
    expect(result.exam.tests[0].directions).toBe('Read each question carefully. Write the letter of the correct answer on the blank.')
    expect(result.exam.tests[0].items[0]).toEqual({ kind: 'mc', q: 'Which part of the plant makes food through photosynthesis?', choices: ['Roots', 'Stem', 'Leaves', 'Flowers'], answer: 2 })
    expect(result.exam.tests[2].items[0]).toEqual({ kind: 'mtf', q: 'Arteries carry blood back to the heart.', underlined: 'Arteries', answer: 'Veins' })
    expect(result.exam.tests[4].extras).toEqual(['Pumps blood']) // written indented under item 2 in the example
    expect(result.exam.tests[5].items[0]).toEqual({ kind: 'enum', q: 'Give the three states of matter.', count: 3, answers: ['Solid', 'Liquid', 'Gas'] })
    expect(result.exam.tests[6].items[0]).toEqual({ kind: 'essay', q: 'Why is it important to protect our forests?', rubric: 'Content 3, Organization 2' })
  })
})

describe('forgiving about whitespace and indentation', () => {
  const body = (indent: string) => file(...HEADER, '## Test I. Multiple Choice {type=mc}', '', '> Directions', '',
    '1. Q one', `${indent}- [ ] a`, `${indent}- [x] b`, '2. Q two', `${indent}- [x] c`, `${indent}- [ ] d`)

  it('reads 3 spaces, 1 space, 2 spaces, 4 spaces, a tab and none the same way', () => {
    const reference = fromMarkdown(body('   '))
    expect(reference.messages).toEqual([])
    for (const indent of ['', ' ', '  ', '    ', '\t']) {
      const other = fromMarkdown(body(indent))
      expect(other.messages, JSON.stringify(indent)).toEqual([])
      expect(other.exam.tests[0].items).toEqual(reference.exam.tests[0].items)
    }
  })

  it('does not mind Windows line endings, a byte-order mark, trailing spaces or blank lines', () => {
    const md = '﻿' + file('', '', ...HEADER, '## Test I. True or False {type=tf}   ', '', '', '>   Directions   ', '', '1.   Statement   ', '', '   Answer:   false   ', '', '').replace(/\n/g, '\r\n')
    const { exam, messages } = fromMarkdown(md)
    expect(messages).toEqual([])
    expect(exam.tests[0].directions).toBe('Directions')
    expect(exam.tests[0].items[0]).toEqual({ kind: 'tf', q: 'Statement', answer: 'FALSE' })
  })

  it('does not care what the items are numbered, or how keys and checkboxes are capitalised', () => {
    const { exam, messages } = fromMarkdown(file(...HEADER, '## Test I. Multiple Choice {type=mc}', '', '> d', '', '5. A', '   - [X] x', '   - [ ] y', '9) B', '   * [x] z', '   + [ ] w', '', '## Test II. True or False {type=tf}', '> d', '2. C', '   ANSWER: True'))
    expect(messages).toEqual([])
    expect(exam.tests[0].items.map((i) => (i as McItem).answer)).toEqual([0, 0])
    expect((exam.tests[1].items[0] as TfItem).answer).toBe('TRUE')
  })
})

describe('errors and warnings carry line numbers', () => {
  it('reports a missing answer with the test, the item and the line', () => {
    const lines = [...HEADER, '## Test I. Multiple Choice {type=mc}', '> d', '1. Q', '   - [x] a', '', '## Test II. True or False {type=tf}', '> d', '1. A', '   Answer: TRUE', '2. B', '   Answer: FALSE', '3. No answer here']
    const result = fromMarkdown(file(...lines))
    const m = result.messages.find((x) => x.text.startsWith('Test II item 3'))
    expect(m).toMatchObject({ severity: 'error', line: lines.indexOf('3. No answer here') + 1 })
    expect(m?.text).toMatch(/no “Answer:” line/)
  })

  it('rejects an answer that is not TRUE or FALSE', () => {
    const lines = [...HEADER, '## Test I. True or False {type=tf}', '> d', '1. A', '   Answer: maybe']
    const result = fromMarkdown(file(...lines))
    expect(result.messages).toEqual([expect.objectContaining({ severity: 'error', line: lines.length, text: expect.stringContaining('“maybe”') })])
    expect((result.exam.tests[0].items[0] as TfItem).answer).toBe('TRUE')
  })

  it('reports Multiple Choice items with no [x], or more than one', () => {
    const result = fromMarkdown(file(...HEADER, '## Test I. Multiple Choice {type=mc}', '> d', '1. none', '   - [ ] a', '   - [ ] b', '2. two', '   - [x] a', '   - [x] b', '3. no choices at all'))
    expect(msg(result, 'Test I item 1')).toMatchObject({ severity: 'error' })
    expect(msg(result, 'Test I item 2')).toMatchObject({ severity: 'warning' })
    expect(msg(result, 'Test I item 3')).toMatchObject({ severity: 'error', text: expect.stringContaining('no choices') })
    expect((result.exam.tests[0].items[1] as McItem).answer).toBe(0)
    expect((result.exam.tests[0].items[2] as McItem).choices).toHaveLength(4)
  })

  it('sorts messages by line', () => {
    const result = fromMarkdown(file('stray text', '---', 'papel: 1', 'x: 1', '---', '## Test I. Essay', '1. q'))
    const lines = result.messages.map((m) => m.line)
    expect(lines).toEqual([...lines].sort((a, b) => a - b))
    expect(lines.length).toBeGreaterThan(1)
  })
})

describe('the header block', () => {
  it('reports a missing header and still reads the tests', () => {
    const result = fromMarkdown(file('## Test I. Essay {type=essay}', '> d', '1. q'))
    expect(result.messages).toEqual([expect.objectContaining({ severity: 'error', line: 1, text: expect.stringContaining('no header block') })])
    expect(result.exam.tests).toHaveLength(1)
    expect(result.exam.settings.paper).toBe('short')
  })

  it('requires the papel: version line', () => {
    const result = fromMarkdown(file('---', 'title: T', '---'))
    expect(msg(result, 'papel')).toMatchObject({ severity: 'error' })
    expect(result.exam.header.title).toBe('T')
  })

  it('opens a file from a newer version, with an error', () => {
    const result = fromMarkdown(file('---', 'papel: 2', 'title: Future', '---', '## Test I. Essay {type=essay}', '1. q'))
    expect(msg(result, 'newer version')).toMatchObject({ severity: 'error', line: 2 })
    expect(result.exam.header.title).toBe('Future')
    expect(result.exam.tests).toHaveLength(1)
  })

  it('names unknown fields and keeps going', () => {
    const result = fromMarkdown(file('---', 'papel: 1', 'colour: red', 'title: T', '---'))
    expect(result.messages).toEqual([expect.objectContaining({ severity: 'warning', line: 3, text: expect.stringContaining('colour') })])
  })

  it('reports invalid YAML on the right line and falls back to defaults', () => {
    const result = fromMarkdown(file('---', 'papel: 1', 'title: "never closed', 'school: X', '---', '## Test I. Essay {type=essay}', '1. q'))
    expect(result.messages.some((m) => m.severity === 'error' && m.line >= 3)).toBe(true)
    expect(result.exam.tests).toHaveLength(1)
  })

  it('copes with a header block that is never closed', () => {
    const result = fromMarkdown(file('---', 'papel: 1', 'title: Unclosed', '', '## Test I. Essay {type=essay}', '1. q'))
    expect(msg(result, 'never closed')).toMatchObject({ severity: 'error', line: 1 })
    expect(result.exam.header.title).toBe('Unclosed')
    expect(result.exam.tests).toHaveLength(1)
  })

  it('checks paper size, margins and numbering', () => {
    const result = fromMarkdown(file('---', 'papel: 1', 'paper: legal', 'marginTop: 5', 'marginLeft: abc', 'marginRight: "0.9"', 'continuousNumbering: maybe', '---'))
    expect(result.exam.settings.paper).toBe('short')
    expect(result.exam.settings.margins).toEqual({ ...DEFAULT_MARGINS, top: 2, right: 0.9 })
    expect(result.exam.settings.continuousNumbering).toBe(false)
    expect(result.messages.map((m) => m.line)).toEqual([3, 4, 5, 7])
    expect(result.messages.every((m) => m.severity === 'warning')).toBe(true)
  })

  it('accepts numbers and booleans written as text, and keys in any case', () => {
    const { exam, messages } = fromMarkdown(file('---', 'Papel: 1', 'TITLE: 2026', 'Paper: A4', 'continuousNumbering: "true"', '---'))
    expect(messages).toEqual([])
    expect(exam.header.title).toBe('2026')
    expect(exam.settings.paper).toBe('a4')
    expect(exam.settings.continuousNumbering).toBe(true)
  })

  it('reports an empty file', () => {
    expect(fromMarkdown('  \n\n').messages).toEqual([expect.objectContaining({ severity: 'error', line: 0 })])
  })
})

describe('test headings', () => {
  it('guesses the type from the title when the tag is missing, and says so', () => {
    const titles: [string, string][] = [
      ['Multiple Choice', 'mc'], ['True or False', 'tf'], ['Modified True or False', 'mtf'], ['Identification', 'id'],
      ['Identification (Word Box)', 'idbox'], ['Matching Type', 'match'], ['Enumeration', 'enum'], ['Essay', 'essay'],
    ]
    for (const [title, type] of titles) {
      const result = fromMarkdown(file(...HEADER, `## Test I. ${title}`, '> d'))
      expect(result.exam.tests[0].type, title).toBe(type)
      expect(result.messages).toEqual([expect.objectContaining({ severity: 'warning', line: HEADER.length + 1, text: expect.stringContaining('no {type=…} tag') })])
    }
  })

  it('skips a test of a type it does not know, with an error naming the line', () => {
    const lines = [...HEADER, '## Test I. Essay {type=essay}', '1. q', '', '## Test II. Fill in the Blanks {type=fillblank}', '1. The ____ is blue.']
    const result = fromMarkdown(file(...lines))
    expect(result.exam.tests.map((t) => t.type)).toEqual(['essay'])
    expect(result.messages).toEqual([expect.objectContaining({ severity: 'error', line: lines.indexOf('## Test II. Fill in the Blanks {type=fillblank}') + 1, text: expect.stringContaining('Test II') })])
  })

  it('uses a known type from the title when the tag has an unknown one', () => {
    const result = fromMarkdown(file(...HEADER, '## Test I. Essay {type=paragraph}', '1. q'))
    expect(result.exam.tests[0].type).toBe('essay')
    expect(result.messages[0]).toMatchObject({ severity: 'warning' })
  })

  it('reads points, and warns about bad ones', () => {
    const ok = fromMarkdown(file(...HEADER, '## Test I. True or False {points=3 type=tf}', '1. q', '   Answer: TRUE'))
    expect(ok.exam.tests[0].pointsPerItem).toBe(3)
    expect(ok.messages).toEqual([])
    for (const bad of ['0', '-1', '2.5', 'many']) {
      const r = fromMarkdown(file(...HEADER, `## Test I. True or False {type=tf points=${bad}}`, '1. q', '   Answer: TRUE'))
      expect(r.exam.tests[0].pointsPerItem, bad).toBe(1)
      expect(r.messages[0], bad).toMatchObject({ severity: 'warning', line: HEADER.length + 1 })
    }
    expect(fromMarkdown(file(...HEADER, '## Test I. Essay {type=essay}', '1. q')).exam.tests[0].pointsPerItem).toBe(5)
  })

  it('does not take the numeral in the title as meaning anything', () => {
    const { exam, messages } = fromMarkdown(file(...HEADER, '## Whatever you like {type=essay}', '1. a', '## Test 99. Another {type=tf}', '1. b', '   Answer: TRUE'))
    expect(messages).toEqual([])
    expect(exam.tests.map((t) => t.type)).toEqual(['essay', 'tf'])
  })
})

describe('never dropping content silently', () => {
  it('keeps text before the first item as part of the directions', () => {
    const lines = [...HEADER, '## Test I. Essay {type=essay}', '> Quoted directions.', 'More directions, not quoted.', '1. q']
    const result = fromMarkdown(file(...lines))
    expect(result.exam.tests[0].directions).toBe('Quoted directions.\nMore directions, not quoted.')
    expect(result.messages).toEqual([expect.objectContaining({ severity: 'warning', line: lines.indexOf('More directions, not quoted.') + 1 })])
  })

  it('keeps lines a test type does not use inside the question', () => {
    const lines = [...HEADER, '## Test I. True or False {type=tf}', '> d', '1. Statement', '   Answer: TRUE', '   Match: left over', '   - [x] left-over choice', '   trailing words']
    const result = fromMarkdown(file(...lines))
    expect((result.exam.tests[0].items[0] as TfItem).q).toBe('Statement\nMatch: left over\n- [x] left-over choice\ntrailing words')
    expect(result.messages.map((m) => m.line)).toEqual([lines.indexOf('   Match: left over') + 1, lines.indexOf('   - [x] left-over choice') + 1, lines.indexOf('   trailing words') + 1])
    expect(result.messages.every((m) => m.severity === 'warning')).toBe(true)
  })

  it('names text that sits before any test, and headings it ignores', () => {
    const lines = ['---', 'papel: 1', '---', 'Notes to self', '# My Exam', 'loose words', '## Test I. Essay {type=essay}', '1. q']
    const result = fromMarkdown(file(...lines))
    expect(result.messages.map((m) => [m.severity, m.line])).toEqual([['warning', 4], ['warning', 5], ['warning', 6]])
    expect(result.messages[0].text).toContain('Notes to self')
    expect(result.exam.tests).toHaveLength(1)
  })

  it('does not find a header block that is not at the top of the file', () => {
    const result = fromMarkdown(file('Notes to self', '---', 'papel: 1', '---', '## Test I. Essay {type=essay}', '1. q'))
    expect(result.messages[0]).toMatchObject({ severity: 'error', line: 1, text: expect.stringContaining('no header block') })
    expect(result.exam.tests).toHaveLength(1)
  })

  it('says when a field appears twice, and when Extra: is used outside Matching', () => {
    const result = fromMarkdown(file(...HEADER, '## Test I. True or False {type=tf}', '> d', '1. q', '   Answer: TRUE', '   Answer: FALSE', '', 'Extra: not a decoy here'))
    expect(result.messages.map((m) => m.text).join('|')).toMatch(/more than one “Answer:” line/)
    expect(result.messages.map((m) => m.text).join('|')).toMatch(/only applies to Matching/)
    expect((result.exam.tests[0].items[0] as TfItem).answer).toBe('TRUE')
  })

  it('accepts decoys written anywhere in a Matching test', () => {
    const { exam, messages } = fromMarkdown(file(...HEADER, '## Test I. Matching Type {type=match}', '> d', '1. A', '   Match: a', '   Extra: indented decoy', '2. B', '   Match: b', '', 'Extra: plain decoy'))
    expect(messages).toEqual([])
    expect(exam.tests[0].extras).toEqual(['indented decoy', 'plain decoy'])
  })
})

describe('Modified True or False underlining', () => {
  const read = (q: string) => fromMarkdown(file(...HEADER, '## Test I. Modified True or False {type=mtf}', '> d', `1. ${q}`, '   Answer: TRUE'))

  it('reads the underlined word and removes the tags', () => {
    const { exam, messages } = read('The <u>heart</u> has four chambers.')
    expect(messages).toEqual([])
    expect(exam.tests[0].items[0]).toMatchObject({ q: 'The heart has four chambers.', underlined: 'heart' })
  })

  it('is fine with no underlined word', () => {
    const { exam, messages } = read('Nothing underlined.')
    expect(messages).toEqual([])
    expect((exam.tests[0].items[0] as MtfItem).underlined).toBe('')
  })

  it('warns about an unclosed tag and about a second underlined word', () => {
    const unclosed = read('A <u>broken tag.')
    expect(unclosed.messages).toEqual([expect.objectContaining({ severity: 'warning', text: expect.stringContaining('never closed') })])
    expect(unclosed.exam.tests[0].items[0]).toMatchObject({ q: 'A broken tag.', underlined: '' })
    const twice = read('<u>One</u> and <u>two</u>.')
    expect(twice.messages).toEqual([expect.objectContaining({ severity: 'warning', text: expect.stringContaining('more than one underlined') })])
    expect(twice.exam.tests[0].items[0]).toMatchObject({ q: 'One and two.', underlined: 'One' })
  })

  it('treats an escaped tag as plain text', () => {
    const { exam } = read('Type \\<u>like this\\</u> literally.')
    expect(exam.tests[0].items[0]).toMatchObject({ q: 'Type <u>like this</u> literally.', underlined: '' })
  })
})

describe('Enumeration answers', () => {
  const read = (...fields: string[]) => fromMarkdown(file(...HEADER, '## Test I. Enumeration {type=enum}', '> d', '1. q', ...fields))

  it('counts the slots, including empty ones', () => {
    expect((read('   Answer: a; b; ; ').exam.tests[0].items[0] as EnumItem)).toMatchObject({ count: 4, answers: ['a', 'b'] })
    expect((read('   Answer:').exam.tests[0].items[0] as EnumItem)).toMatchObject({ count: 1, answers: [] })
  })

  it('splits only on unescaped semicolons, so answers can contain commas and semicolons', () => {
    const BS = String.fromCharCode(92) // a backslash
    const item = read(`   Answer: red, green; blue${BS}; cyan; ${BS}${BS}`).exam.tests[0].items[0] as EnumItem
    expect(item.answers).toEqual(['red, green', 'blue; cyan', BS])
    expect(item.count).toBe(3)
  })

  it('errors when the answer line is missing, or there are too many answers', () => {
    const missing = read()
    expect(missing.messages).toEqual([expect.objectContaining({ severity: 'error' })])
    expect((missing.exam.tests[0].items[0] as EnumItem).count).toBe(3)
    const many = read(`   Answer: ${Array.from({ length: 12 }, (_, i) => i + 1).join('; ')}`)
    expect(many.messages).toEqual([expect.objectContaining({ severity: 'error', text: expect.stringContaining('12 answers') })])
    expect((many.exam.tests[0].items[0] as EnumItem).count).toBe(10)
  })
})
