import { CircleAlert, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Message } from '@/exam/markdown/types'
import { pluralize } from '@/exam/derive'

export interface PendingOpen {
  fileName: string
  messages: Message[]
  /** The exam being edited has changes that were never saved to a file. */
  unsaved: boolean
}

/**
 * Shown before a file replaces the exam being edited, whenever the importer
 * had something to say or there is unsaved work (CLAUDE.md §6.4: show the
 * messages first). Nothing has changed until "Open" is pressed.
 */
export function OpenReviewDialog({
  pending,
  onCancel,
  onConfirm,
}: {
  pending: PendingOpen | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const messages = pending?.messages ?? []
  const errors = messages.filter((m) => m.severity === 'error').length
  const warnings = messages.length - errors

  return (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Open “{pending?.fileName}”?</DialogTitle>
          <DialogDescription>
            {messages.length > 0
              ? `${errors > 0 ? pluralize(errors, 'error', 'errors') : ''}${errors > 0 && warnings > 0 ? ' and ' : ''}${warnings > 0 ? pluralize(warnings, 'warning', 'warnings') : ''} found while reading this file. Nothing has changed yet.`
              : 'Nothing has changed yet.'}
          </DialogDescription>
        </DialogHeader>

        {pending?.unsaved && (
          <p className="rounded-lg bg-muted px-3 py-2 text-[13px]">
            Opening replaces the exam you are editing, which has changes that were never saved to a file.
          </p>
        )}

        {messages.length > 0 && (
          <ul className="-mx-1 flex max-h-72 flex-col gap-1.5 overflow-y-auto px-1" aria-label="Problems found in the file">
            {messages.map((message, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px] leading-snug">
                {message.severity === 'error' ? (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Error" />
                ) : (
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="Warning" />
                )}
                <span>
                  <span className="mr-1.5 font-semibold tabular-nums">{message.line > 0 ? `Line ${message.line}` : 'File'}</span>
                  {message.text}
                </span>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>{errors > 0 ? 'Open anyway' : 'Open'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
