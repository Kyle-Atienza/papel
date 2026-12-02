import { Button } from '@/components/ui/button'
import type { TfItem } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { BLANK_WIDE, itemRow, itemText, itemsTable, run, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { fieldLine } from '@/exam/markdown/text'

const ANSWERS = ['TRUE', 'FALSE'] as const

function Editor({ item, number, onChange }: ItemEditorProps<TfItem>) {
  return (
    <div role="group" aria-label={`Answer to item ${number}`} className="flex items-center gap-1.5">
      <span className="mr-1 text-xs text-muted-foreground">Answer</span>
      {ANSWERS.map((value) => (
        <Button
          key={value}
          type="button"
          variant={item.answer === value ? 'default' : 'outline'}
          className="h-8 px-3.5 text-xs font-bold"
          aria-pressed={item.answer === value}
          onClick={() => onChange({ ...item, answer: value })}
        >
          {value}
        </Button>
      ))}
    </div>
  )
}

function Print({ items, startNumber, showKey }: PrintProps<TfItem>) {
  return items.map((item, i) => (
    <div key={i} className="mb-1.5 flex gap-1.5 break-inside-avoid">
      <AnswerBlank className="min-w-24">{showKey ? item.answer : ''}</AnswerBlank>
      <span>
        {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')}
      </span>
    </div>
  ))
}

function toDocx({ items, startNumber, showKey }: PrintProps<TfItem>, ctx: DocxContext): DocxBlock[] {
  const rows = items.map((item, i) =>
    itemRow(ctx, BLANK_WIDE, showKey ? item.answer : '', [
      itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')}`)]),
    ]),
  )
  return itemsTable(ctx, BLANK_WIDE, rows)
}

function toMarkdown(item: TfItem): string[] {
  return [fieldLine('Answer', item.answer)]
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): TfItem {
  const field = block.take('answer')
  let answer: TfItem['answer'] = 'TRUE'
  if (!field) {
    ctx.error(block.line, 'has no “Answer:” line; TRUE was used.')
  } else if (/^(true|false)$/i.test(field.value)) {
    answer = field.value.toUpperCase() as TfItem['answer']
  } else {
    ctx.error(field.line, `has the answer “${field.value}”, which is not TRUE or FALSE; TRUE was used.`)
  }
  return { kind: 'tf', q: block.q, answer }
}

export const tf = definePlugin<TfItem>({
  type: 'tf',
  label: 'True or False',
  heading: 'TRUE OR FALSE',
  description: 'Write TRUE or FALSE',
  questionLabel: 'Statement',
  questionPlaceholder: 'Type a statement…',
  defaultDirections:
    'Write TRUE if the statement is correct and FALSE if it is not.',
  defaultPointsPerItem: 1,
  blankItem: () => ({ kind: 'tf', q: '', answer: 'TRUE' }),
  ItemEditor: Editor,
  Print,
  toDocx,
  toMarkdown,
  fromMarkdown,
})
