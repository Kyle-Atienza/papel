import type { Document } from 'docx'
import { examPoints, pluralize, startNumbers, testNumeral, testPoints } from '@/exam/derive'
import { PAPERS } from '@/exam/paper'
import type { Exam } from '@/exam/types'
import { PLUGINS } from '@/tests/registry'
import {
  BODY_FONT,
  KEY_FONT,
  KEY_RED,
  SIZE,
  blankCell,
  cell,
  row,
  run,
  spacer,
  table,
  type Docx,
  type DocxBlock,
  type DocxContext,
} from './docx-kit'
import { exportTitle } from './file'

/** Inches to twips (1/1440 in), the unit Word uses for page geometry. */
const twips = (inches: number) => Math.round(inches * 1440)

/** Word keeps its header and footer area at least this far from the paper edge (0.49 in by default). */
const HEADER_FOOTER_DISTANCE = 708

/** "Name: ________" lines: a label cell, then a cell whose bottom border is the line. */
function studentInfo(ctx: DocxContext, totalPoints: number): DocxBlock[] {
  const { d } = ctx
  const labelLeft = 1750 // wide enough for "Grade & Section:"
  const labelRight = 800
  const tail = 700 // room for "/ 25" after the score line
  const gap = 432
  const lineLeft = Math.floor((ctx.width - gap) * 0.6) - labelLeft
  const rightWidth = ctx.width - gap - Math.floor((ctx.width - gap) * 0.6)
  const lineRight = rightWidth - labelRight - tail

  const label = (width: number, text: string) =>
    cell(ctx, width, [
      new d.Paragraph({ spacing: { before: 100, after: 0 }, children: [run(ctx, text, { size: SIZE.small })] }),
    ])
  const text = (width: number, value: string) =>
    cell(ctx, width, [
      new d.Paragraph({ spacing: { before: 100, after: 0 }, children: [run(ctx, value, { size: SIZE.small })] }),
    ], { margins: { top: 0, bottom: 0, left: 80, right: 0 } })
  const nothing = (width: number) => cell(ctx, width, [spacer(ctx)])

  return [
    table(ctx, [labelLeft, lineLeft, gap, labelRight, lineRight, tail], [
      row(ctx, [
        label(labelLeft, 'Name:'), blankCell(ctx, lineLeft, ''), nothing(gap),
        label(labelRight, 'Score:'), blankCell(ctx, lineRight, ''), text(tail, `/ ${totalPoints}`),
      ]),
      row(ctx, [
        label(labelLeft, 'Grade & Section:'), blankCell(ctx, lineLeft, ''), nothing(gap),
        label(labelRight, 'Date:'), blankCell(ctx, lineRight + tail, '', { columnSpan: 2 }),
      ]),
    ]),
  ]
}

/** The whole exam as a Word document — the same content and order as the preview. */
export function buildDocument(d: Docx, exam: Exam, showKey: boolean): Document {
  const { header, settings, tests } = exam
  const paper = PAPERS[settings.paper]
  const margin = {
    top: twips(settings.margins.top),
    bottom: twips(settings.margins.bottom),
    left: twips(settings.margins.left),
    right: twips(settings.margins.right),
  }
  const ctx: DocxContext = { d, width: paper.widthTwips - margin.left - margin.right }
  const starts = startNumbers(exam)
  const centered = { alignment: d.AlignmentType.CENTER, spacing: { before: 0, after: 0 } }

  const children: DocxBlock[] = [
    new d.Paragraph({ ...centered, children: [run(ctx, header.school, { size: SIZE.small })] }),
    new d.Paragraph({
      ...centered,
      spacing: { before: 20, after: 0 },
      children: [run(ctx, header.title, { bold: true, allCaps: true, size: SIZE.title })],
    }),
    new d.Paragraph({
      ...centered,
      children: [run(ctx, `${header.subject} · ${header.term}`, { size: SIZE.small })],
    }),
    spacer(ctx, 160),
    ...studentInfo(ctx, examPoints(exam)),
  ]

  if (showKey) {
    children.push(
      new d.Paragraph({
        alignment: d.AlignmentType.CENTER,
        spacing: { before: 200, after: 0 },
        children: [
          run(ctx, "ANSWER KEY — TEACHER'S COPY", {
            font: KEY_FONT,
            bold: true,
            size: SIZE.key,
            color: KEY_RED,
            characterSpacing: 24,
          }),
        ],
      }),
    )
  }

  tests.forEach((test, i) => {
    const plugin = PLUGINS[test.type]
    children.push(
      // keepNext holds the heading and directions on the same page as the first item.
      new d.Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: 300, after: 40 },
        children: [
          run(ctx, `TEST ${testNumeral(i)}. ${plugin.heading} `, { bold: true }),
          run(ctx, `(${pluralize(testPoints(test), 'point', 'points')})`),
        ],
      }),
      new d.Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: 0, after: 140 },
        children: [run(ctx, `Directions: ${test.directions}`, { italics: true })],
      }),
      ...plugin.toDocx({ test, items: test.items, startNumber: starts[i], showKey }, ctx),
    )
  })

  // A Word body has to end with a paragraph, not a table.
  children.push(spacer(ctx))

  return new d.Document({
    creator: 'Papel',
    title: exportTitle(header, showKey),
    styles: { default: { document: { run: { font: BODY_FONT, size: SIZE.body }, paragraph: { spacing: { after: 0 } } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: paper.widthTwips, height: paper.heightTwips },
            margin: {
              ...margin,
              // The page has no header or footer, but Word still reads these distances; keep them inside the margin.
              header: Math.min(HEADER_FOOTER_DISTANCE, margin.top),
              footer: Math.min(HEADER_FOOTER_DISTANCE, margin.bottom),
            },
          },
        },
        children,
      },
    ],
  })
}
