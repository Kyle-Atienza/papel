import { AddTestCard } from '@/components/add-test-card'
import { AppHeader } from '@/components/app-header'
import { ExamDetailsCard } from '@/components/exam-details-card'
import { PaperPreview } from '@/components/paper-preview'
import { TestList } from '@/components/test-list'
import { Toaster } from '@/components/ui/sonner'

export default function App() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      {/* Split Desk: editor on the left, live paper on the right. They stack on a phone, editor first. */}
      <div className="flex flex-wrap items-start print:block">
        <aside className="box-border flex max-w-[560px] min-w-0 flex-[1_1_420px] flex-col gap-3.5 p-5 print:hidden">
          <ExamDetailsCard />
          <TestList />
          <AddTestCard />
        </aside>
        <main className="box-border flex min-w-0 flex-[999_1_560px] flex-col items-center gap-3 px-6 pt-6 pb-16 print:block print:p-0">
          <PaperPreview />
        </main>
      </div>
      <Toaster position="bottom-center" duration={2800} />
    </div>
  )
}
