import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { wordBox } from '@/exam/derive'
import type { IdItem, TestType } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { BLANK_WIDE, INK, cell, itemRow, itemText, itemsTable, row, run, spacer, table, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { escapeValue, fieldLine } from '@/exam/markdown/text'

function Editor({ item, onChange }: ItemEditorProps<IdItem>) {
  return (
    <Field label="Answer">
      <Input value={item.answer} onChange={(e) => onChange({ ...item, answer: e.target.value })} />
    </Field>
  )
}

function Print({ test, items, startNumber, showKey }: PrintProps<IdItem>) {
  const box = test.type === 'idbox' ? wordBox(items) : []
  return (
    <>
      {box.length > 0 && (
        <div className="mb-2.5 flex break-inside-avoid flex-wrap justify-center gap-x-7 gap-y-1 border border-paper-ink px-3.5 py-2">
          {box.map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
      )}
      {items.map((item, i) => (
        <div key={i} className="mb-1.5 flex gap-1.5 break-inside-avoid">
          <AnswerBlank className="min-w-24">{showKey ? item.answer : ''}</AnswerBlank>
          <span>
            {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')}
          </span>
        </div>
      ))}
    </>
  )
}

function toDocx({ test, items, startNumber, showKey }: PrintProps<IdItem>, ctx: DocxContext): DocxBlock[] {
  const { d } = ctx
  const box = test.type === 'idbox' ? wordBox(items) : []
  const edge = { style: d.BorderStyle.SINGLE, size: 6, color: INK }
  const noLine = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  const wordBoxBlocks: DocxBlock[] =
    box.length === 0
      ? []
      : [
          table(
            ctx,
            [ctx.width],
            [
              row(ctx, [
                cell(
                  ctx,
                  ctx.width,
                  [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [run(ctx, box.join('\u2003\u2003'))] })],
                  {
                    // The same border on the table and the cell: some apps read only one of the two,
                    // and Word draws a single line where they coincide.
                    borders: { top: edge, bottom: edge, left: edge, right: edge },
                    margins: { top: 100, bottom: 100, left: 200, right: 200 },
                  },
                ),
              ]),
            ],
            0,
            { top: edge, bottom: edge, left: edge, right: edge, insideHorizontal: noLine, insideVertical: noLine },
          ),
          spacer(ctx, 80), // also keeps Word from merging the box with the table below it
        ]
  const rows = items.map((item, i) =>
    itemRow(ctx, BLANK_WIDE, showKey ? item.answer : '', [
      itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')}`)]),
    ]),
  )
  return [...wordBoxBlocks, ...itemsTable(ctx, BLANK_WIDE, rows)]
}

function toMarkdown(item: IdItem): string[] {
  return [fieldLine('Answer', escapeValue(item.answer))]
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): IdItem {
  const field = block.take('answer')
  if (!field) ctx.error(block.line, 'has no “Answer:” line; the answer was left blank.')
  return { kind: 'id', q: block.q, answer: field?.value ?? '' }
}

/** Identification and Identification-with-word-box share items and editor; only the printout differs. */
function identification(
  type: Extract<TestType, 'id' | 'idbox'>,
  label: string,
  description: string,
  defaultDirections: string,
) {
  return definePlugin<IdItem>({
    type,
    label,
    heading: 'IDENTIFICATION',
    description,
    defaultDirections,
    questionLabel: 'Description',
    questionPlaceholder: 'Describe the term students should identify…',
    defaultPointsPerItem: 1,
    blankItem: () => ({ kind: 'id', q: '', answer: '' }),
    ItemEditor: Editor,
    Print,
    toDocx,
    toMarkdown,
    fromMarkdown,
  })
}

export const id = identification(
  'id',
  'Identification',
  'Write the term being described',
  'Identify what is being described. Write your answer on the blank before each number.',
)
export const idbox = identification(
  'idbox',
  'Identification (Word Box)',
  'Pick answers from a box of choices',
  'Choose your answer from the box below. Write it on the blank before each number.',
)
