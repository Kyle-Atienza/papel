import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

interface SegmentedProps<T extends string> {
  /** Accessible name of the group. */
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; title?: string }[]
  size?: 'default' | 'sm'
  className?: string
}

/** A pill-shaped single-choice switch (paper size, preview layout). One option is always selected. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  size = 'default',
  className,
}: SegmentedProps<T>) {
  const small = size === 'sm'
  return (
    <ToggleGroup
      aria-label={label}
      spacing={0.5}
      value={[value]}
      // Pressing the active option again would un-press it; ignore that so something stays selected.
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next[0])
        if (picked) onChange(picked.value)
      }}
      className={cn('rounded-[9px] bg-muted p-[3px]', small && 'rounded-lg bg-border p-0.5', className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          title={option.title}
          className={cn(
            'h-8 rounded-[7px] px-3 text-[13px] font-semibold text-muted-foreground hover:bg-transparent aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs hover:aria-pressed:bg-card',
            small && 'h-6 rounded-md px-2.5 text-xs',
          )}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
