import type { ExamHeader } from '@/exam/types'

/** "First Quarterly Examination" → "First Quarterly Examination" / "… — Answer Key" (for window and PDF titles). */
export function exportTitle(header: ExamHeader, showKey: boolean): string {
  const title = header.title.trim() || 'Exam'
  return showKey ? `${title} — Answer Key` : title
}

/** A safe file name: "Grade 6 Exam (Q1)" → "grade-6-exam-q1-answer-key.docx". Letters from any script are kept. */
export function exportFileName(header: ExamHeader, showKey: boolean, extension: string): string {
  const slug = header.title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'exam'}${showKey ? '-answer-key' : ''}.${extension}`
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
