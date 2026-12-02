import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import type { MtfItem } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { BLANK_WIDE, itemRow, itemText, itemsTable, run, underlined, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { escapeBlock, escapeValue, fieldLine } from '@/exam/markdown/text'

function Editor({ item, onChange }: ItemEditorProps<MtfItem>) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Underlined word">
        <Input
          placeholder="e.g. Arteries"
          value={item.underlined}
          onChange={(e) => onChange({ ...item, underlined: e.target.value })}
        />
      </Field>
      <Field label="Answer: TRUE, or the correct word">
        <Input value={item.answer} onChange={(e) => onChange({ ...item, answer: e.target.value })} />
      </Field>
    </div>
  )
}

/** Splits the statement around the underlined word; no match means nothing is underlined. */
function splitAround(q: string, word: string) {
  const at = word ? q.indexOf(word) : -1
  if (at < 0) return { pre: q, word: '', post: '' }
  return { pre: q.slice(0, at), word, post: q.slice(at + word.length) }
}

function Print({ items, startNumber, showKey }: PrintProps<MtfItem>) {
  return items.map((item, i) => {
    const { pre, word, post } = splitAround(orPlaceholder(item.q, '[Type a question]'), item.underlined)
    return (
      <div key={i} className="mb-1.5 flex gap-1.5 break-inside-avoid">
        <AnswerBlank className="min-w-24">{showKey ? item.answer : ''}</AnswerBlank>
        <span>
          {startNumber + i}. {pre}
          <u>{word}</u>
          {post}
        </span>
      </div>
    )
  })
}

function toDocx({ items, startNumber, showKey }: PrintProps<MtfItem>, ctx: DocxContext): DocxBlock[] {
  const rows = items.map((item, i) => {
    const { pre, word, post } = splitAround(orPlaceholder(item.q, '[Type a question]'), item.underlined)
    return itemRow(ctx, BLANK_WIDE, showKey ? item.answer : '', [
      itemText(ctx, [run(ctx, `${startNumber + i}. ${pre}`), ...(word ? [underlined(ctx, word)] : []), run(ctx, post)]),
    ])
  })
  return itemsTable(ctx, BLANK_WIDE, rows)
}

// Stand-ins (private-use characters) for the <u> tags while the statement is escaped (so a literal "<u>" in it can't be confused with a tag).
const OPEN = '\uE000'
const CLOSE = '\uE001'
const STRIP_MARKERS = /[\uE000\uE001]/g
const PUNCTUATION = /[!-/:-@[-`{-~]/

/** Where the underlined word sits in the statement (its first occurrence, as in the preview); -1 if it doesn't. */
function underlineAt(item: MtfItem): number {
  const word = item.underlined.replace(STRIP_MARKERS, '')
  return word ? item.q.replace(STRIP_MARKERS, '').indexOf(word) : -1
}

/** The statement with the underlined word wrapped in <u>…</u>. */
function questionToMarkdown(item: MtfItem): string {
  const q = item.q.replace(STRIP_MARKERS, '')
  const word = item.underlined.replace(STRIP_MARKERS, '')
  const at = underlineAt(item)
  const marked = at < 0 ? q : q.slice(0, at) + OPEN + word + CLOSE + q.slice(at + word.length)
  return escapeBlock(marked).replace(/\uE000/g, '<u>').replace(/\uE001/g, '</u>')
}

function toMarkdown(item: MtfItem): string[] {
  const lines = [fieldLine('Answer', escapeValue(item.answer))]
  // A word that isn't in the statement can't be marked with tags, so it gets a line of its own.
  if (item.underlined.trim() && underlineAt(item) < 0) lines.push(fieldLine('Underlined', escapeValue(item.underlined)))
  return lines
}

/** Reads the statement's escapes and its first <u>…</u> pair. */
function readUnderline(raw: string, ctx: ParseContext, line: number): { q: string; underlined: string } {
  let q = ''
  let word = ''
  let state: 'before' | 'inside' | 'after' = 'before'
  let pairs = 0
  for (let i = 0; i < raw.length; ) {
    const here = raw.slice(i, i + 4).toLowerCase()
    if (raw[i] === '\\' && i + 1 < raw.length && PUNCTUATION.test(raw[i + 1])) {
      q += raw[i + 1]
      if (state === 'inside') word += raw[i + 1]
      i += 2
    } else if (here.startsWith('<u>')) {
      if (state === 'before') state = 'inside'
      pairs++
      i += 3
    } else if (here === '</u>') {
      if (state === 'inside') state = 'after'
      i += 4
    } else {
      q += raw[i]
      if (state === 'inside') word += raw[i]
      i++
    }
  }
  if (state === 'inside') {
    ctx.warn(line, 'has an <u> tag that is never closed, so no word was underlined.')
    word = ''
  } else if (pairs > 1) {
    ctx.warn(line, 'has more than one underlined word; only the first is kept underlined.')
  }
  return { q: q.trim(), underlined: word.trim() }
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): MtfItem {
  const { q, underlined } = readUnderline(block.qRaw, ctx, block.line)
  const answer = block.take('answer')
  const separate = block.take('underlined')
  if (!answer) ctx.error(block.line, 'has no “Answer:” line (TRUE, or the corrected word); the answer was left blank.')
  return { kind: 'mtf', q, underlined: underlined || separate?.value || '', answer: answer?.value ?? '' }
}

export const mtf = definePlugin<MtfItem>({
  type: 'mtf',
  label: 'Modified True or False',
  heading: 'MODIFIED TRUE OR FALSE',
  description: 'If false, correct the underlined word',
  questionLabel: 'Statement',
  questionPlaceholder: 'Type a statement, then name its underlined word below…',
  defaultDirections:
    'Write TRUE if the statement is correct. If it is false, write the word that should replace the underlined word.',
  defaultPointsPerItem: 1,
  blankItem: () => ({ kind: 'mtf', q: '', underlined: '', answer: 'TRUE' }),
  ItemEditor: Editor,
  Print,
  toDocx,
  questionToMarkdown,
  toMarkdown,
  fromMarkdown,
})
