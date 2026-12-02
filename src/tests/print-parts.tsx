import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** `value` if it has text, otherwise a visible placeholder for the preview. */
export function orPlaceholder(value: string, placeholder: string): string {
  return value.trim() ? value : placeholder
}

/**
 * The ruled blank students write on. In the answer-key copy it holds the
 * answer, in red.
 */
export function AnswerBlank({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-block h-5 shrink-0 border-b border-paper-ink text-center font-key text-xs/5 font-bold text-destructive',
        className,
      )}
    >
      {children}
    </span>
  )
}
