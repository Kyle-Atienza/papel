import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { matchColumnB } from '@/exam/derive'
import type { MatchItem } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { BLANK_NARROW, TEXT_GAP, blankCell, cell, itemText, row, run, spacer, table, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { escapeValue, fieldLine } from '@/exam/markdown/text'

function Editor({ item, onChange }: ItemEditorProps<MatchItem>) {
  return (
    <Field label="Column B — its match">
      <Input value={item.match} onChange={(e) => onChange({ ...item, match: e.target.value })} />
    </Field>
  )
}

function Print({ test, items, startNumber, showKey }: PrintProps<MatchItem>) {
  const columnB = matchColumnB(
    items.map((it) => ({ ...it, match: orPlaceholder(it.match, '[match]') })),
    test.extras,
  )
  return (
    <div className="grid grid-cols-2 gap-x-6 break-inside-avoid">
      <div>
        <div className="mb-1 pl-[62px] font-bold">Column A</div>
        {items.map((item, i) => (
          <div key={i} className="mb-1 flex gap-1.5">
            <AnswerBlank className="w-14">{showKey ? columnB.keyLetters[i] : ''}</AnswerBlank>
            <span>
              {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')}
            </span>
          </div>
        ))}
      </div>
      <div>
        <div className="mb-1 font-bold">Column B</div>
        {columnB.entries.map((entry, pos) => (
          <div key={pos} className="mb-1">
            {String.fromCharCode(65 + pos)}. {entry}
          </div>
        ))}
      </div>
    </div>
  )
}

function toDocx({ test, items, startNumber, showKey }: PrintProps<MatchItem>, ctx: DocxContext): DocxBlock[] {
  const columnB = matchColumnB(
    items.map((it) => ({ ...it, match: orPlaceholder(it.match, '[match]') })),
    test.extras,
  )
  const gap = 360
  const colA = Math.floor((ctx.width - BLANK_NARROW - gap) / 2)
  const colB = ctx.width - BLANK_NARROW - gap - colA
  const textMargin = { top: 0, bottom: 0, left: TEXT_GAP, right: 0 }
  const empty = (width: number) => cell(ctx, width, [spacer(ctx)])
  const heading = (text: string) =>
    new ctx.d.Paragraph({ spacing: { before: 0, after: 0 }, children: [run(ctx, text, { bold: true })] })

  // Column A items and Column B choices sit side by side, one pair per row.
  const rows = [
    row(ctx, [
      empty(BLANK_NARROW),
      cell(ctx, colA, [heading('Column A')], { margins: textMargin }),
      empty(gap),
      cell(ctx, colB, [heading('Column B')]),
    ]),
  ]
  for (let i = 0; i < Math.max(items.length, columnB.entries.length); i++) {
    const item = items[i]
    const entry = columnB.entries[i]
    rows.push(
      row(ctx, [
        item ? blankCell(ctx, BLANK_NARROW, showKey ? columnB.keyLetters[i] : '') : empty(BLANK_NARROW),
        item
          ? cell(ctx, colA, [itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')}`)])], {
              margins: textMargin,
            })
          : empty(colA),
        empty(gap),
        entry !== undefined
          ? cell(ctx, colB, [itemText(ctx, [run(ctx, `${String.fromCharCode(65 + i)}. ${entry}`)])])
          : empty(colB),
      ]),
    )
  }
  return [table(ctx, [BLANK_NARROW, colA, gap, colB], rows)]
}

function toMarkdown(item: MatchItem): string[] {
  return [fieldLine('Match', escapeValue(item.match))]
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): MatchItem {
  const field = block.take('match')
  if (!field) ctx.error(block.line, 'has no “Match:” line; the match was left blank.')
  return { kind: 'match', q: block.q, match: field?.value ?? '' }
}

export const match = definePlugin<MatchItem>({
  type: 'match',
  label: 'Matching Type',
  heading: 'MATCHING TYPE',
  description: 'Pair Column A with Column B',
  questionLabel: 'Column A',
  questionPlaceholder: 'Column A item, e.g. Lungs',
  defaultDirections:
    'Match the items in Column A with those in Column B. Write the letter of the correct answer on the blank.',
  defaultPointsPerItem: 1,
  blankItem: () => ({ kind: 'match', q: '', match: '' }),
  ItemEditor: Editor,
  Print,
  toDocx,
  toMarkdown,
  fromMarkdown,
  usesExtras: true,
})
