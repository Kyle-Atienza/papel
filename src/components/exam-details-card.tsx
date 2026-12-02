import { Field } from '@/components/field'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { setHeader, useExamStore } from '@/exam/store'

export function ExamDetailsCard() {
  const header = useExamStore((s) => s.exam.header)

  return (
    <Card>
      <CardContent>
        <h2 className="mb-3 text-[13px] font-semibold tracking-[.06em] text-muted-foreground uppercase">Exam details</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="School" className="col-span-2">
            <Input value={header.school} onChange={(e) => setHeader({ school: e.target.value })} />
          </Field>
          <Field label="Subject & grade">
            <Input value={header.subject} onChange={(e) => setHeader({ subject: e.target.value })} />
          </Field>
          <Field label="School year / term">
            <Input value={header.term} onChange={(e) => setHeader({ term: e.target.value })} />
          </Field>
        </div>
      </CardContent>
    </Card>
  )
}
