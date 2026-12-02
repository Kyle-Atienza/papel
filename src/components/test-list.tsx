import { TestCard } from '@/components/test-card'
import { examItemCount, examPoints } from '@/exam/derive'
import { useExamStore } from '@/exam/store'
import { useUiStore } from '@/exam/ui-store'

export function TestList() {
  const exam = useExamStore((s) => s.exam)
  const openTestId = useUiStore((s) => s.openTestId)
  const { tests } = exam

  return (
    <>
      <div className="flex items-baseline justify-between px-0.5 pt-1">
        <h2 className="text-base font-bold">Tests</h2>
        <span className="text-[13px] text-muted-foreground">
          {tests.length} tests · {examItemCount(exam)} items · {examPoints(exam)} pts
        </span>
      </div>
      {tests.map((test, i) => (
        <TestCard
          key={test.id}
          test={test}
          index={i}
          isFirst={i === 0}
          isLast={i === tests.length - 1}
          isOpen={openTestId === test.id}
        />
      ))}
    </>
  )
}
