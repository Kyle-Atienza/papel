// Small builders shared by every test type's `toDocx`.
//
// `docx` is large, so it is never imported at module level: the exporter loads
// it on demand and passes the module in as `ctx.d`. This file only imports
// *types* from it, which are erased at build time.
import type * as DocxModule from 'docx'

export type Docx = typeof DocxModule
export type DocxBlock = DocxModule.Paragraph | DocxModule.Table

export interface DocxContext {
  d: Docx
  /** Printable width between the page margins, in twips (1/1440 in). */
  width: number
}

export const BODY_FONT = 'Times New Roman'
export const KEY_FONT = 'Arial'
export const INK = '111111'
export const RULE = '9AA0A6'
export const KEY_RED = 'B42318'

/** Font sizes in half-points: the preview's 14px body is 12pt on paper. */
export const SIZE = { body: 24, small: 23, title: 30, key: 20 }

/** Blank column widths in twips: 0.7 in (Multiple Choice, Matching) and 1.2 in (the rest). */
export const BLANK_NARROW = 1008
export const BLANK_WIDE = 1728
/** Space between the blank and the question text. */
export const TEXT_GAP = 140
/** Space above each item, matching the preview's 6–8px gap. */
export const ITEM_GAP = 110

export function run(ctx: DocxContext, text: string, options: Partial<DocxModule.IRunOptions> = {}) {
  return new ctx.d.TextRun({ text, ...options })
}

export function underlined(ctx: DocxContext, text: string) {
  return run(ctx, text, { underline: { type: ctx.d.UnderlineType.SINGLE } })
}

/** A paragraph of item text with the standard gap above it. */
export function itemText(
  ctx: DocxContext,
  children: DocxModule.ParagraphChild[],
  options: Partial<DocxModule.IParagraphOptions> = {},
) {
  return new ctx.d.Paragraph({ spacing: { before: ITEM_GAP, after: 0 }, children, ...options })
}

/**
 * The ruled blank students write on: a table cell whose bottom border is the
 * line. (A cell border spans the whole cell in every app; a paragraph border
 * shrinks to the text in some.) In the answer-key copy the answer sits on it
 * in red.
 */
export function blankCell(
  ctx: DocxContext,
  width: number,
  answer: string,
  options: { keepNext?: boolean; columnSpan?: number } = {},
) {
  const { d } = ctx
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  return new d.TableCell({
    width: { size: width, type: d.WidthType.DXA },
    columnSpan: options.columnSpan,
    verticalAlign: d.VerticalAlign.BOTTOM,
    borders: { top: none, left: none, right: none, bottom: { style: d.BorderStyle.SINGLE, size: 6, color: INK } },
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    children: [
      new d.Paragraph({
        alignment: d.AlignmentType.CENTER,
        keepNext: options.keepNext,
        spacing: { before: ITEM_GAP, after: 0 },
        children: answer ? [run(ctx, answer, { font: KEY_FONT, bold: true, size: SIZE.key, color: KEY_RED })] : [],
      }),
    ],
  })
}

/** A tiny paragraph: the separator Word needs between two tables, and the one a cell must end with. */
export function spacer(ctx: DocxContext, twips = 40) {
  return new ctx.d.Paragraph({ spacing: { before: 0, after: 0, line: twips, lineRule: ctx.d.LineRuleType.EXACT } })
}

export function cell(
  ctx: DocxContext,
  width: number,
  children: DocxBlock[],
  options: Partial<DocxModule.ITableCellOptions> = {},
) {
  const { d } = ctx
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  // A cell must end with a paragraph, not a table.
  const last = children[children.length - 1]
  const content = last instanceof d.Table ? [...children, spacer(ctx)] : children
  return new d.TableCell({
    width: { size: width, type: d.WidthType.DXA },
    borders: { top: none, bottom: none, left: none, right: none },
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    children: content.length > 0 ? content : [spacer(ctx)],
    ...options,
  })
}

/** A table row that never splits across two pages. */
export function row(ctx: DocxContext, cells: DocxModule.TableCell[]) {
  return new ctx.d.TableRow({ cantSplit: true, children: cells })
}

export function table(
  ctx: DocxContext,
  widths: number[],
  rows: DocxModule.TableRow[],
  indent = 0,
  borders: DocxModule.ITableBordersOptions = ctx.d.TableBorders.NONE,
) {
  const { d } = ctx
  return new d.Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: d.WidthType.DXA },
    columnWidths: widths,
    layout: d.TableLayoutType.FIXED,
    borders,
    indent: { size: indent, type: d.WidthType.DXA },
    margins: { marginUnitType: d.WidthType.DXA, top: 0, bottom: 0, left: 0, right: 0 },
    rows,
  })
}

/** One numbered item: a ruled blank on the left, the item's content on the right. */
export function itemRow(ctx: DocxContext, blankWidth: number, answer: string, content: DocxBlock[]) {
  const bodyWidth = ctx.width - blankWidth
  return row(ctx, [
    blankCell(ctx, blankWidth, answer),
    cell(ctx, bodyWidth, content, { margins: { top: 0, bottom: 0, left: TEXT_GAP, right: 0 } }),
  ])
}

/**
 * The standard "blank | numbered text" table used by most test types.
 * Returns nothing for a test with no items: a table without rows makes Word
 * report the file as corrupt.
 */
export function itemsTable(ctx: DocxContext, blankWidth: number, rows: DocxModule.TableRow[]): DocxBlock[] {
  return rows.length > 0 ? [table(ctx, [blankWidth, ctx.width - blankWidth], rows)] : []
}
