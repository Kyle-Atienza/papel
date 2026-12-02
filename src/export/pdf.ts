import type { Exam } from '@/exam/types'
import { exportTitle } from './file'

/**
 * PDF export uses the browser's print engine on the live preview (CLAUDE.md
 * §7: print CSS + `break-inside: avoid`), so the PDF is the preview — same
 * components, same fonts, real selectable text, and it works offline.
 * The print stylesheet (see `PaperPreview` and `index.css`) hides the editor
 * and sizes the sheet to the chosen paper.
 */
export function exportPdf(exam: Exam, showKey: boolean): void {
  // "Save as PDF" proposes the page title as the file name.
  const previousTitle = document.title
  document.title = exportTitle(exam.header, showKey)
  const restore = () => {
    document.title = previousTitle
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  window.print()
}
