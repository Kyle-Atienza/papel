import { toast } from 'sonner'
import { FileMenu } from '@/components/file-menu'
import { Logo } from '@/components/logo'
import { PageSetup } from '@/components/page-setup'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { PAPER_SIZES, PAPERS } from '@/exam/paper'
import { setHeader, setPaper, useExamStore } from '@/exam/store'
import { setShowKey, useUiStore } from '@/exam/ui-store'
import { exportDocx } from '@/export/docx'
import { useHasUnsavedChanges } from '@/export/markdown-file'
import { exportPdf } from '@/export/pdf'

/** The exports read the current exam and answer-key choice at click time, so these buttons never re-render for them. */
function handleExportPdf() {
  toast('In the print window, choose “Save as PDF” as the destination.', { duration: 6000 })
  exportPdf(useExamStore.getState().exam, useUiStore.getState().showKey)
}

function handleExportWord() {
  const promise = exportDocx(useExamStore.getState().exam, useUiStore.getState().showKey)
  toast.promise(promise, {
    loading: 'Preparing Word file…',
    success: (fileName) => `Downloaded ${fileName}`,
    error: 'Could not create the Word file. Please try again.',
  })
}

export function AppHeader() {
  const title = useExamStore((s) => s.exam.header.title)
  const paper = useExamStore((s) => s.exam.settings.paper)
  const showKey = useUiStore((s) => s.showKey)
  const unsaved = useHasUnsavedChanges()

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b bg-card px-6 py-3 print:hidden">
      <div className="flex items-center gap-2.5">
        <Logo />
        <span className="text-[17px] font-bold">Papel</span>
      </div>
      <div className="h-6 w-px bg-border" aria-hidden="true" />
      <Input
        aria-label="Exam title"
        value={title}
        onChange={(e) => setHeader({ title: e.target.value })}
        className="w-60 min-w-60 border-transparent px-2 text-[15px] font-semibold shadow-none hover:border-input"
      />
      <span role="status" className="text-xs text-muted-foreground">
        {unsaved ? 'Unsaved changes' : 'All changes saved'}
      </span>
      <div className="flex-1" />

      <FileMenu />

      <Segmented
        label="Paper size"
        value={paper}
        onChange={setPaper}
        options={PAPER_SIZES.map((size) => ({ value: size, label: PAPERS[size].label, title: PAPERS[size].size }))}
      />

      <PageSetup />

      <Label className="h-9 cursor-pointer gap-2 px-2.5 text-[13px]">
        <Switch checked={showKey} onCheckedChange={setShowKey} />
        Answer key
      </Label>

      <Button variant="outline" size="lg" className="px-3.5 text-[13px] font-semibold" onClick={handleExportWord}>
        Export Word
      </Button>
      <Button size="lg" className="px-4 text-[13px] font-semibold" onClick={handleExportPdf}>
        Export PDF
      </Button>
    </header>
  )
}
