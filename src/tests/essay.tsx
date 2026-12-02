import type { EssayItem } from '@/exam/types'
import { definePlugin, type PrintProps } from './plugin'
import { orPlaceholder } from './print-parts'
import { RULE, itemText, run, type DocxBlock, type DocxContext } from '@/export/docx-kit'
import type { ItemBlock } from '@/exam/markdown/types'
import { escapeValue, fieldLine } from '@/exam/markdown/text'

const RULED_LINES = 4

function Print({ test, items, startNumber }: PrintProps<EssayItem>) {
  return items.map((item, i) => (
    <div key={i} className="mb-2 break-inside-avoid">
      <div>
        {startNumber + i}. {orPlaceholder(item.q, '[Type a question]')} ({test.pointsPerItem} pts)
      </div>
      {Array.from({ length: RULED_LINES }, (_, k) => (
        <div key={k} className="ml-[18px] h-[26px] border-b border-paper-rule" />
      ))}
    </div>
  ))
}

function toDocx({ test, items, startNumber }: PrintProps<EssayItem>, ctx: DocxContext): DocxBlock[] {
  const { d } = ctx
  return items.flatMap((item, i) => [
    itemText(ctx, [run(ctx, `${startNumber + i}. ${orPlaceholder(item.q, '[Type a question]')} (${test.pointsPerItem} pts)`)], {
      keepNext: true,
    }),
    // Ruled answer lines: empty paragraphs with a bottom border, kept together with the prompt.
    ...Array.from(
      { length: RULED_LINES },
      (_, k) =>
        new d.Paragraph({
          keepNext: k < RULED_LINES - 1,
          indent: { left: 360 },
          spacing: { before: 0, after: 0, line: 470, lineRule: d.LineRuleType.EXACT },
          border: { bottom: { style: d.BorderStyle.SINGLE, size: 4, color: RULE, space: 1 } },
        }),
    ),
  ])
}

function toMarkdown(item: EssayItem): string[] {
  return item.rubric?.trim() ? [fieldLine('Rubric', escapeValue(item.rubric))] : []
}

function fromMarkdown(block: ItemBlock): EssayItem {
  const rubric = block.take('rubric')
  return rubric?.value ? { kind: 'essay', q: block.q, rubric: rubric.value } : { kind: 'essay', q: block.q }
}

export const essay = definePlugin<EssayItem>({
  type: 'essay',
  label: 'Essay',
  heading: 'ESSAY',
  description: 'Answer in sentences or a paragraph',
  questionLabel: 'Question',
  questionPlaceholder: 'Type the essay prompt…',
  defaultDirections: 'Answer the following in three to five sentences.',
  defaultPointsPerItem: 5,
  blankItem: () => ({ kind: 'essay', q: '' }),
  Print,
  toDocx,
  toMarkdown,
  fromMarkdown,
})
