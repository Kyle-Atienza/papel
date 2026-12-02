import type { ComponentProps } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** A small caption above a form control. The control goes inside, so the label is implicit. */
export function Field({ label, className, children, ...props }: ComponentProps<'label'> & { label: string }) {
  return (
    <Label
      className={cn('flex-col items-stretch gap-1 text-xs leading-normal font-normal text-muted-foreground', className)}
      {...props}
    >
      {label}
      {children}
    </Label>
  )
}
