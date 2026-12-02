import { Field } from '@/components/field'
import { NumberInput } from '@/components/number-input'
import { Input } from '@/components/ui/input'
import type { EnumItem } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { blankCell, cell, itemText, row, run, spacer, table, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { escapeValue, fieldLine, splitUnescaped, unescape } from '@/exam/markdown/text'

const MAX_ANSWERS = 10

function Editor({ item, number, onChange }: ItemEditorProps<EnumItem>) {
  const setAnswer = (index: number, value: string) => {
    // Pad with empty strings when typing into a slot beyond what is stored.
    const answers = Array.from({ length: Math.max(item.answers.length, index + 1) }, (_, i) => item.answers[i] ?? '')
    answers[index] = value
    onChange({ ...item, answers })
  }

  // Lowering the count keeps the extra answers, so raising it again restores them.
  return (
    <div className="flex flex-col gap-2">
      <Field label="No. of answers" className="w-28">
        <NumberInput
          min={1}
          max={MAX_ANSWERS}
          value={item.count}
          onValueChange={(count) => onChange({ ...item, count })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        {Array.from({ length: item.count }, (_, i) => (
          <Input
            key={i}
            aria-label={`Item ${number}, expected answer ${i + 1}`}
            placeholder={`Answer ${i + 1}`}
            value={item.answers[i] ?? ''}
            onChange={(e) => setAnswer(i, e.target.value)}
          />
        ))}
      </div>
    </div>
  )
}

function Print({ items, startNumber, showKey }: PrintProps<EnumItem>) {
  return items.map((item, i) => (
    <div key={i} className="mb-2 break-inside-avoid">
      <div>
        {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')}
      </div>
      <div className="grid grid-cols-3 gap-x-[18px] gap-y-1.5 pt-1 pl-[18px]">
        {Array.from({ length: item.count }, (_, k) => (
          <div key={k} className="flex gap-1">
            <span>{k + 1}.</span>
            <AnswerBlank className="flex-1">{showKey ? (item.answers[k] ?? '').trim() : ''}</AnswerBlank>
          </div>
        ))}
      </div>
    </div>
  ))
}

function toDocx({ items, startNumber, showKey }: PrintProps<EnumItem>, ctx: DocxContext): DocxBlock[] {
  const indent = 360
  const perRow = 3
  const numberWidth = 360
  const gap = 300
  const lineWidth = Math.floor((ctx.width - indent - perRow * numberWidth - (perRow - 1) * gap) / perRow)
  const widths: number[] = []
  for (let c = 0; c < perRow; c++) widths.push(numberWidth, lineWidth, ...(c < perRow - 1 ? [gap] : []))

  return items.flatMap((item, i) => {
    const rows = []
    for (let first = 0; first < item.count; first += perRow) {
      const cells = []
      for (let c = 0; c < perRow; c++) {
        const k = first + c
        const used = k < item.count
        cells.push(cell(ctx, numberWidth, [used ? itemText(ctx, [run(ctx, `${k + 1}.`)]) : spacer(ctx)]))
        cells.push(
          used
            ? blankCell(ctx, lineWidth, showKey ? (item.answers[k] ?? '').trim() : '')
            : cell(ctx, lineWidth, [spacer(ctx)]),
        )
        if (c < perRow - 1) cells.push(cell(ctx, gap, [spacer(ctx)]))
      }
      rows.push(row(ctx, cells))
    }
    return [
      // keepNext holds the question on the same page as its answer lines.
      itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')}`)], { keepNext: true }),
      table(ctx, widths, rows, indent),
    ]
  })
}

function toMarkdown(item: EnumItem): string[] {
  // One slot per expected answer, so the count survives even while some answers are still empty.
  // (Answers hidden beyond the count are not printed, so they are not saved either.)
  const slots = Array.from({ length: item.count }, (_, i) => escapeValue(item.answers[i] ?? '').replace(/;/g, '\\;'))
  return [fieldLine('Answer', slots.join('; ').trimEnd())]
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): EnumItem {
  const field = block.take('answer')
  if (!field) {
    ctx.error(block.line, 'has no “Answer:” line (answers separated by “;”); three empty answer slots were used.')
    return { kind: 'enum', q: block.q, count: 3, answers: [] }
  }
  let answers = splitUnescaped(field.raw, ';').map((part) => unescape(part.trim()))
  if (answers.length > MAX_ANSWERS) {
    ctx.error(field.line, `lists ${answers.length} answers, but a question can have at most ${MAX_ANSWERS}; the rest were left out.`)
    answers = answers.slice(0, MAX_ANSWERS)
  }
  const count = answers.length
  while (answers.length > 0 && answers[answers.length - 1] === '') answers.pop()
  return { kind: 'enum', q: block.q, count, answers }
}

export const enumeration = definePlugin<EnumItem>({
  type: 'enum',
  label: 'Enumeration',
  heading: 'ENUMERATION',
  description: 'List the items asked for',
  questionLabel: 'Question',
  questionPlaceholder: 'What should students enumerate?',
  defaultDirections: 'Enumerate what is being asked.',
  defaultPointsPerItem: 1,
  blankItem: () => ({ kind: 'enum', q: '', count: 3, answers: [] }),
  ItemEditor: Editor,
  Print,
  toDocx,
  toMarkdown,
  fromMarkdown,
})
