import { useMemo } from 'react'
import { fromMarkdown } from '@/exam/markdown/parse'
import { toMarkdown } from '@/exam/markdown/serialize'
import type { ParseResult } from '@/exam/markdown/types'
import { replaceExam, useExamStore } from '@/exam/store'
import type { Exam } from '@/exam/types'
import { markSaved, setOpenTest, useUiStore } from '@/exam/ui-store'
import { downloadBlob, exportFileName } from './file'

/**
 * Saves the exam as a Papel Markdown file (CLAUDE.md §6) and returns its name.
 * The file always holds the answer key, whatever the preview is showing.
 */
export function saveMarkdownFile(): string {
  const exam = useExamStore.getState().exam
  const markdown = toMarkdown(exam)
  const fileName = exportFileName(exam.header, false, 'md')
  downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), fileName)
  markSaved(markdown)
  return fileName
}

/** Reads a chosen file. Nothing in the app changes until `openExam` is called with the result. */
export async function readMarkdownFile(file: File): Promise<ParseResult> {
  return fromMarkdown(await file.text())
}

/** Replaces the exam being edited with `exam` and counts it as saved. */
export function openExam(exam: Exam): void {
  replaceExam(exam)
  setOpenTest(exam.tests[0]?.id ?? null)
  markSaved(toMarkdown(exam))
}

function isDirty(exam: Exam, savedMarkdown: string): boolean {
  return toMarkdown(exam) !== savedMarkdown
}

/** Whether the exam has changed since it was last saved to, or opened from, a file. */
export function hasUnsavedChanges(): boolean {
  return isDirty(useExamStore.getState().exam, useUiStore.getState().savedMarkdown)
}

export function useHasUnsavedChanges(): boolean {
  const exam = useExamStore((s) => s.exam)
  const saved = useUiStore((s) => s.savedMarkdown)
  return useMemo(() => isDirty(exam, saved), [exam, saved])
}
