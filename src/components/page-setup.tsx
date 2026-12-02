import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Field } from '@/components/field'
import { NumberInput } from '@/components/number-input'
import { Button, buttonVariants } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { DEFAULT_MARGINS, MARGIN_LIMITS } from '@/exam/paper'
import { resetMargins, setMargins, useExamStore } from '@/exam/store'
import type { PageMargins } from '@/exam/types'
import { cn } from '@/lib/utils'

const SIDES: { side: keyof PageMargins; label: string }[] = [
  { side: 'top', label: 'Top' },
  { side: 'bottom', label: 'Bottom' },
  { side: 'left', label: 'Left' },
  { side: 'right', label: 'Right' },
]

function MarginField({ side, label }: { side: keyof PageMargins; label: string }) {
  const value = useExamStore((s) => s.exam.settings.margins[side])

  return (
    <Field label={label}>
      <div className="relative">
        <NumberInput
          aria-label={`${label} margin in inches`}
          decimals={2}
          step={0.05}
          min={MARGIN_LIMITS.min}
          max={MARGIN_LIMITS.max}
          value={value}
          onValueChange={(inches) => setMargins({ [side]: inches })}
          className="pr-8"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs">
          in
        </span>
      </div>
    </Field>
  )
}

/**
 * Page setup: margins for now. It is a popover, not a dialog, so the preview
 * stays visible and shows each change as you type. The settings live in the
 * exam, so the preview, the PDF and the Word file all use them.
 */
export function PageSetup() {
  const isDefault = useExamStore((s) =>
    SIDES.every(({ side }) => s.exam.settings.margins[side] === DEFAULT_MARGINS[side]),
  )

  return (
    <Popover>
      <PopoverTrigger
        className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'gap-2 px-3.5 text-[13px] font-semibold')}
      >
        <SlidersHorizontal aria-hidden="true" />
        Page setup
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 gap-3.5 p-4">
        <PopoverHeader>
          <PopoverTitle className="text-[15px] font-bold">Page setup</PopoverTitle>
          <PopoverDescription className="text-[13px]">
            Margins apply to the preview, the PDF and the Word file.
          </PopoverDescription>
        </PopoverHeader>

        <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-x-2.5 gap-y-3 border-0 p-0">
          <legend className="mb-2 p-0 text-[13px] font-semibold text-muted-foreground uppercase tracking-[.06em]">
            Margins
          </legend>
          {SIDES.map(({ side, label }) => (
            <MarginField key={side} side={side} label={label} />
          ))}
        </fieldset>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {MARGIN_LIMITS.min}–{MARGIN_LIMITS.max} in. Most printers can’t print closer than {MARGIN_LIMITS.min} in to the edge.
          </p>
          <Button variant="ghost" size="sm" className="shrink-0 gap-1.5" disabled={isDefault} onClick={() => resetMargins()}>
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
