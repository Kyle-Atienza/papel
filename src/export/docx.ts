import type { Exam } from '@/exam/types'
import { buildDocument } from './build-docx'
import { downloadBlob, exportFileName } from './file'

/**
 * Builds the exam as a .docx in the browser and downloads it. The `docx`
 * library is large, so it is only fetched when you actually export.
 * Resolves to the file name.
 */
export async function exportDocx(exam: Exam, showKey: boolean): Promise<string> {
  const d = await import('docx')
  const blob = await d.Packer.toBlob(buildDocument(d, exam, showKey))
  const fileName = exportFileName(exam.header, showKey, 'docx')
  downloadBlob(blob, fileName)
  return fileName
}
