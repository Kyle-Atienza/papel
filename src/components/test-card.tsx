import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react'
import { memo } from 'react'
import { Field } from '@/components/field'
import { NumberInput } from '@/components/number-input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Textarea } from '@/components/ui/textarea'
import { pluralize, testNumeral, testPoints } from '@/exam/derive'
import { addItem, moveTest, removeItem, removeTest, updateItem, updateTest } from '@/exam/store'
import type { Test } from '@/exam/types'
import { setOpenTest } from '@/exam/ui-store'
import { cn } from '@/lib/utils'
import { PLUGINS } from '@/tests/registry'

interface TestCardProps {
  test: Test
  /** Position in the exam; drives the Roman numeral. */
  index: number
  isFirst: boolean
  isLast: boolean
  isOpen: boolean
}

/**
 * One collapsible test in the editor. Memoised: the store keeps the identity
 * of every test you did not touch, so typing in one test re-renders only it.
 */
export const TestCard = memo(function TestCard({ test, index, isFirst, isLast, isOpen }: TestCardProps) {
  const plugin = PLUGINS[test.type]
  const ItemEditor = plugin.ItemEditor
  const numeral = testNumeral(index)
  const points = testPoints(test)

  return (
    <Card className={cn('gap-0 py-0', isOpen && 'ring-primary/40')}>
      <Collapsible open={isOpen} onOpenChange={(open) => setOpenTest(open ? test.id : null)}>
        <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-2">
          <CollapsibleTrigger className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Badge
              variant="secondary"
              className="h-[26px] min-w-[34px] rounded-md bg-brand-soft px-1.5 text-xs font-bold text-brand-strong"
            >
              {numeral}
            </Badge>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">{plugin.label}</span>
              <span className="text-xs text-muted-foreground">
                {pluralize(test.items.length, 'item', 'items')} · {pluralize(points, 'point', 'points')}
              </span>
            </span>
            <ChevronDown
              className="ml-auto size-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Move Test ${numeral} up`}
            disabled={isFirst}
            onClick={() => moveTest(test.id, -1)}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Move Test ${numeral} down`}
            disabled={isLast}
            onClick={() => moveTest(test.id, 1)}
          >
            <ArrowDown />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Delete Test ${numeral}`}
            onClick={() => removeTest(test.id)}
          >
            <Trash2 />
          </Button>
        </div>

        <CollapsibleContent className="flex flex-col gap-2.5 px-4 pt-1 pb-4">
          <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2.5">
            <Field label="Directions">
              <Textarea
                rows={2}
                value={test.directions}
                onChange={(e) => updateTest(test.id, { directions: e.target.value })}
              />
            </Field>
            <Field label="Pts / item">
              <NumberInput
                min={1}
                value={test.pointsPerItem}
                onValueChange={(pointsPerItem) => updateTest(test.id, { pointsPerItem })}
              />
            </Field>
          </div>

          <div>
            {test.items.map((item, i) => (
              <div key={i} className="flex gap-2.5 border-t py-3.5">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground/80">
                  {i + 1}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Textarea
                    rows={2}
                    aria-label={`${plugin.questionLabel} ${i + 1}`}
                    placeholder={plugin.questionPlaceholder}
                    value={item.q}
                    onChange={(e) => updateItem(test.id, i, { ...item, q: e.target.value })}
                  />
                  {ItemEditor && (
                    <ItemEditor item={item} number={i + 1} onChange={(next) => updateItem(test.id, i, next)} />
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="text-muted-foreground hover:text-foreground"
                  aria-label={`Delete item ${i + 1}`}
                  onClick={() => removeItem(test.id, i)}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>

          <Button
            variant="outline"
            className="h-10 border-dashed border-muted-foreground/40 text-[13px] font-semibold text-primary hover:text-primary"
            onClick={() => addItem(test.id)}
          >
            + Add item
          </Button>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
})
