import type { PageMargins, PaperSize } from './types'

export interface PaperSpec {
  label: string
  /** Shown as a tooltip and next to "Live preview". */
  size: string
  /** Minimum height of the preview sheet, in px (at preview scale). */
  minHeight: number
  /** CSS `@page size` value. */
  pageSize: string
  /** Page width in CSS px (96 dpi) — used to scale the preview up to a full page when printing. */
  widthPx: number
  /** Page size in twips (1/1440 in), for the Word export. */
  widthTwips: number
  heightTwips: number
}

export const PAPERS: Record<PaperSize, PaperSpec> = {
  short: { label: 'Short', size: '8.5 × 11 in', minHeight: 880, pageSize: '8.5in 11in', widthPx: 816, widthTwips: 12240, heightTwips: 15840 },
  long: { label: 'Long', size: '8.5 × 13 in', minHeight: 1040, pageSize: '8.5in 13in', widthPx: 816, widthTwips: 12240, heightTwips: 18720 },
  a4: { label: 'A4', size: '210 × 297 mm', minHeight: 962, pageSize: '210mm 297mm', widthPx: 794, widthTwips: 11906, heightTwips: 16838 },
}

export const PAPER_SIZES = Object.keys(PAPERS) as PaperSize[]

export function paperName(paper: PaperSize): string {
  return `${PAPERS[paper].label} (${PAPERS[paper].size})`
}

/**
 * The preview sheet is drawn 680px wide, which is a scale model of the page:
 * 680px ↔ 8.5in (×1.2 = 816px) and 880px ↔ 11in. Printing the same markup
 * with `zoom` set to this factor fills the page exactly, so the PDF wraps
 * every line the way the preview does.
 */
export const PREVIEW_WIDTH_PX = 680

export function printZoom(paper: PaperSize): number {
  return PAPERS[paper].widthPx / PREVIEW_WIDTH_PX
}

/** Page margins a new exam starts with (and "Reset" returns to), in inches. */
export const DEFAULT_MARGINS: PageMargins = { top: 0.65, bottom: 0.65, left: 0.7, right: 0.7 }

/**
 * Smallest and largest margin, in inches. Most printers cannot print closer
 * than about a quarter inch to the edge, and 2 in at both sides still leaves
 * a usable text column on every paper size.
 */
export const MARGIN_LIMITS = { min: 0.25, max: 2 }

/** Keeps a margin inside the limits and at two decimals, so 0.65 + 0.05 is 0.7, not 0.7000000000000001. */
export function clampMargin(inches: number): number {
  const bounded = Math.min(MARGIN_LIMITS.max, Math.max(MARGIN_LIMITS.min, inches))
  return Math.round(bounded * 100) / 100
}

/** How many preview px one inch of paper takes: the 680px sheet is a scale model of the page width. */
export function previewPxPerInch(paper: PaperSize): number {
  return (PREVIEW_WIDTH_PX * 96) / PAPERS[paper].widthPx
}

export interface SheetPadding {
  top: number
  right: number
  bottom: number
  left: number
}

/** The margins as padding on the preview sheet, in preview-scale px. */
export function sheetPadding(paper: PaperSize, margins: PageMargins): SheetPadding {
  const k = previewPxPerInch(paper)
  return { top: margins.top * k, right: margins.right * k, bottom: margins.bottom * k, left: margins.left * k }
}

/** Width of the text area on the sheet, in preview-scale px. */
export function sheetContentWidth(paper: PaperSize, margins: PageMargins): number {
  const { left, right } = sheetPadding(paper, margins)
  return PREVIEW_WIDTH_PX - left - right
}

/** Height of the text area on one page, in preview-scale px. */
export function pageContentHeight(paper: PaperSize, margins: PageMargins): number {
  const { top, bottom } = sheetPadding(paper, margins)
  return PAPERS[paper].minHeight - top - bottom
}
