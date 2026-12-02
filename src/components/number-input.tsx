import { useState, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'

interface NumberInputProps extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> {
  value: number
  onValueChange: (value: number) => void
  min?: number
  max?: number
  /** Digits allowed after the point; 0 (the default) means whole numbers only. */
  decimals?: number
}

/**
 * Number field that clamps to [min, max] (whole numbers unless `decimals` is set). While you type it keeps your
 * raw text, so clearing the field to type a new number doesn't snap to the
 * minimum; on blur it shows the committed value again.
 */
export function NumberInput({ value, onValueChange, min = 1, max, decimals = 0, ...props }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <Input
      type="number"
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(e) => {
        const raw = e.target.value
        setDraft(raw)
        const parsed = decimals > 0 ? parseFloat(raw) : parseInt(raw, 10)
        if (Number.isNaN(parsed)) return
        const bounded = Math.min(max ?? Infinity, Math.max(min, parsed))
        const scale = 10 ** decimals
        onValueChange(Math.round(bounded * scale) / scale)
      }}
      onBlur={() => setDraft(null)}
      {...props}
    />
  )
}
