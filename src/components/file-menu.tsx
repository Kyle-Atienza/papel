import { ChevronDown, FolderOpen, Save } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { OpenReviewDialog, type PendingOpen } from '@/components/open-review-dialog'
import { buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { ParseResult } from '@/exam/markdown/types'
import { hasUnsavedChanges, openExam, readMarkdownFile, saveMarkdownFile } from '@/export/markdown-file'
import { cn } from '@/lib/utils'

/** File ▾ → Open… / Save as .md. Opening shows what the importer found before it replaces anything. */
export function FileMenu() {
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<(PendingOpen & { result: ParseResult }) | null>(null)

  function finishOpen(fileName: string, result: ParseResult) {
    openExam(result.exam)
    toast.success(`Opened ${fileName}`)
  }

  async function handleFile(file: File) {
    let result: ParseResult
    try {
      result = await readMarkdownFile(file)
    } catch {
      toast.error(`Could not read ${file.name}.`)
      return
    }
    const unsaved = hasUnsavedChanges()
    if (result.messages.length === 0 && !unsaved) finishOpen(file.name, result)
    else setPending({ fileName: file.name, messages: result.messages, unsaved, result })
  }

  function handleSave() {
    const fileName = saveMarkdownFile()
    toast.success(`Saved ${fileName}`, {
      description: 'It contains the answer key, so keep it to yourself and share the PDF or Word copy instead.',
      duration: 8000,
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'gap-1.5 px-3.5 text-[13px] font-semibold')}
        >
          File
          <ChevronDown aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => input.current?.click()}>
            <FolderOpen aria-hidden="true" />
            Open…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleSave}>
            <Save aria-hidden="true" />
            Save as .md
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <input
        ref={input}
        type="file"
        accept=".md,.markdown,text/markdown,text/plain"
        // The menu's "Open…" is the control people use; this input only supplies the file picker.
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // so choosing the same file again still opens it
          if (file) void handleFile(file)
        }}
      />

      <OpenReviewDialog
        pending={pending}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) finishOpen(pending.fileName, pending.result)
          setPending(null)
        }}
      />
    </>
  )
}
