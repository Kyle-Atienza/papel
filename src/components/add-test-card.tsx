import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { addTest } from '@/exam/store'
import { setOpenTest } from '@/exam/ui-store'
import { PLUGINS, TEST_TYPES } from '@/tests/registry'

export function AddTestCard() {
  return (
    <Card>
      <CardContent>
        <h2 className="mb-1 text-[15px] font-bold">Add a test</h2>
        <p className="mb-3 text-[13px] text-muted-foreground">
          Each test is numbered and formatted for you — no tabs, no tables to fix.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {TEST_TYPES.map((type) => (
            <Button
              key={type}
              variant="outline"
              className="h-auto flex-col items-start justify-start gap-0.5 rounded-[10px] px-3 py-2.5 text-left whitespace-normal hover:border-primary hover:bg-accent"
              onClick={() => setOpenTest(addTest(type))}
            >
              <span className="text-[13px] font-semibold">{PLUGINS[type].label}</span>
              <span className="text-xs font-normal text-muted-foreground">{PLUGINS[type].description}</span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
