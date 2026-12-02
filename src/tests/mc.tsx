import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LETTERS } from '@/exam/derive'
import type { McItem } from '@/exam/types'
import { definePlugin, type ItemEditorProps, type PrintProps } from './plugin'
import { AnswerBlank, orPlaceholder } from './print-parts'
import { BLANK_NARROW, TEXT_GAP, blankCell, cell, itemText, row, run, spacer, table, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import { escapeValue } from '@/exam/markdown/text'

function Editor({ item, number, onChange }: ItemEditorProps<McItem>) {
  return (
    <>
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5">
        {item.choices.map((choice, ci) => {
          const letter = LETTERS[ci]
          const isAnswer = item.answer === ci
          return (
            <div key={ci} className="flex items-center gap-1.5">
              <Button
                type="button"
                variant={isAnswer ? 'default' : 'outline'}
                size="icon"
                className="size-8 rounded-full font-bold"
                aria-label={`Mark choice ${letter.toUpperCase()} of item ${number} as the answer`}
                aria-pressed={isAnswer}
                onClick={() => onChange({ ...item, answer: ci })}
              >
                {letter}
              </Button>
              <Input
                aria-label={`Item ${number}, choice ${letter.toUpperCase()}`}
                placeholder={`Choice ${letter.toUpperCase()}`}
                value={choice}
                onChange={(e) =>
                  onChange({ ...item, choices: item.choices.map((c, i) => (i === ci ? e.target.value : c)) })
                }
              />
            </div>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">Tap a letter to mark the correct answer.</p>
    </>
  )
}

function Print({ items, startNumber, showKey }: PrintProps<McItem>) {
  return items.map((item, i) => (
    <div key={i} className="mb-2 flex gap-1.5 break-inside-avoid">
      <AnswerBlank className="w-14">{showKey ? LETTERS[item.answer] : ''}</AnswerBlank>
      <div className="min-w-0 flex-1">
        <div>
          {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')}
        </div>
        <div className="grid grid-cols-2 gap-x-4 pl-[18px]">
          {item.choices.map((choice, ci) => (
            <span key={ci}>
              {LETTERS[ci]}. {orPlaceholder(choice, '[choice]')}
            </span>
          ))}
        </div>
      </div>
    </div>
  ))
}

function toDocx({ items, startNumber, showKey }: PrintProps<McItem>, ctx: DocxContext): DocxBlock[] {
  // One flat table (nested tables are fragile): a blank column, then two choice columns.
  // The question row spans both choice columns; each following row holds two choices.
  const choiceA = Math.floor((ctx.width - BLANK_NARROW) / 2)
  const choiceB = ctx.width - BLANK_NARROW - choiceA
  const choiceIndent = { top: 0, bottom: 0, left: TEXT_GAP + 360, right: 0 }
  const rows = items.flatMap((item, i) => {
    const pairs = Array.from({ length: Math.ceil(item.choices.length / 2) }, (_, p) => [2 * p, 2 * p + 1])
    const question = row(ctx, [
      blankCell(ctx, BLANK_NARROW, showKey ? LETTERS[item.answer] : '', { keepNext: pairs.length > 0 }),
      cell(
        ctx,
        choiceA + choiceB,
        [
          itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')}`)], {
            keepNext: pairs.length > 0,
          }),
        ],
        { columnSpan: 2, margins: { top: 0, bottom: 0, left: TEXT_GAP, right: 0 } },
      ),
    ])
    const choiceRows = pairs.map((pair, p) => {
      const keep = p < pairs.length - 1 // keep the choices together with the question
      const choice = (index: number, width: number) =>
        cell(
          ctx,
          width,
          [
            new ctx.d.Paragraph({
              keepNext: keep,
              children: [
                run(ctx, index < item.choices.length ? `${LETTERS[index]}. ${orPlaceholder(item.choices[index], '[choice]')}` : ''),
              ],
            }),
          ],
          { margins: choiceIndent },
        )
      return row(ctx, [cell(ctx, BLANK_NARROW, [spacer(ctx)]), choice(pair[0], choiceA), choice(pair[1], choiceB)])
    })
    return [question, ...choiceRows]
  })
  return rows.length > 0 ? [table(ctx, [BLANK_NARROW, choiceA, choiceB], rows)] : []
}

function toMarkdown(item: McItem): string[] {
  return item.choices.map((choice, i) => `- [${i === item.answer ? 'x' : ' '}] ${escapeValue(choice)}`.trimEnd())
}

function fromMarkdown(block: ItemBlock, ctx: ParseContext): McItem {
  const lines = block.takeChoices()
  const choices = lines.map((line) => line.text)
  if (lines.length === 0) {
    ctx.error(block.line, 'has no choices (lines like “- [ ] Roots”); four empty choices were added.')
    choices.push('', '', '', '')
  }
  const marked = lines.flatMap((line, i) => (line.checked ? [i] : []))
  if (lines.length > 0 && marked.length === 0) {
    ctx.error(block.line, 'has no correct choice marked with [x]; the first choice was used.')
  } else if (marked.length > 1) {
    ctx.warn(lines[marked[1]].line, 'has more than one choice marked [x]; the first one was used.')
  }
  return { kind: 'mc', q: block.q, choices, answer: marked[0] ?? 0 }
}

export const mc = definePlugin<McItem>({
  type: 'mc',
  label: 'Multiple Choice',
  heading: 'MULTIPLE CHOICE',
  description: 'Choose the best answer from a–d',
  questionLabel: 'Question',
  questionPlaceholder: 'Type the question…',
  defaultDirections:
    'Read each question carefully. Write the letter of the correct answer on the blank before each number.',
  defaultPointsPerItem: 1,
  blankItem: () => ({ kind: 'mc', q: '', choices: ['', '', '', ''], answer: 0 }),
  ItemEditor: Editor,
  Print,
  toDocx,
  toMarkdown,
  fromMarkdown,
})
