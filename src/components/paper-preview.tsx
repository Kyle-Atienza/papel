import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { Segmented } from '@/components/segmented'
import { examPoints, pluralize, startNumbers, testNumeral, testPoints } from '@/exam/derive'
import {
  PAPERS,
  PREVIEW_WIDTH_PX,
  pageContentHeight,
  paperName,
  printZoom,
  sheetContentWidth,
  sheetPadding,
} from '@/exam/paper'
import { measureBlocks, paginate, samePages, type PageSlice } from '@/exam/paginate'
import { useExamStore } from '@/exam/store'
import type { Exam } from '@/exam/types'
import { setPreviewMode, useUiStore, type PreviewMode } from '@/exam/ui-store'
import { cn } from '@/lib/utils'
import { PLUGINS } from '@/tests/registry'

const SHEET_SHADOW = 'shadow-[0_1px_2px_rgba(16,24,40,.08),0_12px_32px_rgba(16,24,40,.10)]'
const PAPER_TEXT = 'font-paper text-sm leading-normal text-paper-ink'

const VIEW_OPTIONS: { value: PreviewMode; label: string; title: string }[] = [
  { value: 'continuous', label: 'Continuous', title: 'One long sheet' },
  { value: 'paged', label: 'Pages', title: 'Show where each page ends' },
]

function InfoLine({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <span>{label}</span>
      <span className="flex-1 border-b border-paper-ink" />
      {children}
    </div>
  )
}

/**
 * Everything that goes on the paper, as one unbroken column: header, student
 * info, optional key banner, then the tests. It is rendered once to print (and
 * to measure), and again inside each page of the paged view.
 */
function SheetContent({ exam, showKey, ref }: { exam: Exam; showKey: boolean; ref?: Ref<HTMLDivElement> }) {
  const { header, tests } = exam
  const starts = startNumbers(exam)

  return (
    <div ref={ref}>
      <header className="text-center">
        <div className="text-[13px]">{header.school}</div>
        <h1 className="mt-0.5 text-[17px] font-bold uppercase">{header.title}</h1>
        <div className="text-[13px]">
          {header.subject} · {header.term}
        </div>
      </header>

      <div className="mt-5 mb-1 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-6 gap-y-2 text-[13px]">
        <InfoLine label="Name:" />
        <InfoLine label="Score:">
          <span>/ {examPoints(exam)}</span>
        </InfoLine>
        <InfoLine label="Grade & Section:" />
        <InfoLine label="Date:" />
      </div>

      {showKey && (
        <div className="mt-3 text-center font-key text-[11px] font-bold tracking-[.12em] text-destructive">
          ANSWER KEY — TEACHER'S COPY
        </div>
      )}

      {tests.map((test, i) => {
        const plugin = PLUGINS[test.type]
        const { Print } = plugin
        return (
          <section key={test.id} className="mt-[18px]">
            {/* Keep the heading and directions on the same page as the first item. */}
            <div className="break-after-avoid font-bold">
              TEST {testNumeral(i)}. {plugin.heading}{' '}
              <span className="font-normal">({pluralize(testPoints(test), 'point', 'points')})</span>
            </div>
            <div className="mt-0.5 mb-2.5 break-after-avoid break-inside-avoid italic">Directions: {test.directions}</div>
            <Print test={test} items={test.items} startNumber={starts[i]} showKey={showKey} />
          </section>
        )
      })}
    </div>
  )
}

/** Scale that fits a fixed-width sheet into the space available (phones are narrower than the sheet). */
function useFitScale(sheetWidth: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setScale(Math.min(1, el.clientWidth / sheetWidth))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [sheetWidth])

  return [ref, scale] as const
}

/** The "Pages" view: one sheet per page, each showing its slice of the same content. */
function PagedSheets({ exam, showKey, pages }: { exam: Exam; showKey: boolean; pages: PageSlice[] }) {
  const { paper: paperSize, margins } = exam.settings
  const paper = PAPERS[paperSize]
  const padding = sheetPadding(paperSize, margins)
  const [fitRef, scale] = useFitScale(PREVIEW_WIDTH_PX)

  return (
    <div ref={fitRef} className="w-full print:hidden" aria-hidden="true">
      <div className="mx-auto flex flex-col items-center gap-6" style={{ width: PREVIEW_WIDTH_PX, zoom: scale }}>
        {pages.map((page, i) => (
          <figure key={i} data-page={i + 1} className="m-0 flex flex-col items-center gap-1.5">
            <div
              className={cn('box-border overflow-hidden bg-white', PAPER_TEXT, SHEET_SHADOW)}
              style={{
                width: PREVIEW_WIDTH_PX,
                height: paper.minHeight,
                padding: `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`,
              }}
            >
              {/* A window onto the content: only this page's blocks show through. */}
              <div style={{ height: page.height, overflow: 'hidden' }}>
                <div style={{ width: sheetContentWidth(paperSize, margins), marginTop: -Math.round(page.start) }}>
                  <SheetContent exam={exam} showKey={showKey} />
                </div>
              </div>
            </div>
            <figcaption className="font-sans text-xs text-muted-foreground">
              Page {i + 1} of {pages.length}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

/** The live preview: what the printout will look like. Everything here is derived from the exam. */
export function PaperPreview() {
  const exam = useExamStore((s) => s.exam)
  const showKey = useUiStore((s) => s.showKey)
  const previewMode = useUiStore((s) => s.previewMode)
  const { settings } = exam
  const padding = sheetPadding(settings.paper, settings.margins)
  const paged = previewMode === 'paged'

  const contentRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<PageSlice[]>([])

  // Paged view: measure the unbroken column after every change and work out the page breaks.
  useLayoutEffect(() => {
    if (!paged || !contentRef.current) return
    const next = paginate(measureBlocks(contentRef.current), pageContentHeight(settings.paper, settings.margins))
    setPages((current) => (samePages(current, next) ? current : next))
  }, [paged, exam, showKey, settings.paper, settings.margins])

  return (
    <>
      {/* Zero page margin keeps the browser from printing its own date/URL header and footer;
          the sheet's own padding, cloned onto every page, supplies the margins instead. */}
      <style>{`@media print { @page { size: ${PAPERS[settings.paper].pageSize}; margin: 0 } }`}</style>

      <div className="flex w-full max-w-[680px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs text-muted-foreground print:hidden">
        <span>Live preview — exactly what will print</span>
        <div className="flex items-center gap-3">
          <Segmented label="Preview layout" size="sm" value={previewMode} onChange={setPreviewMode} options={VIEW_OPTIONS} />
          <span>{paperName(settings.paper)}</span>
        </div>
      </div>

      {/* The continuous sheet is what prints. In the paged view it moves off-screen (still laid out, so
          it can be measured) and the pages are shown instead. */}
      <article
        className={cn(
          'mx-auto box-border min-h-[var(--sheet-min-h)] w-full max-w-[680px] bg-white pt-[var(--pad-t)] pr-[var(--pad-r)] pb-[var(--pad-b)] pl-[var(--pad-l)]',
          PAPER_TEXT,
          SHEET_SHADOW,
          paged && 'pointer-events-none fixed top-0 -left-[10000px] min-h-0 w-[680px] max-w-none shadow-none',
          'print:static print:m-0 print:min-h-0 print:w-[679px] print:max-w-none print:shadow-none print:[box-decoration-break:clone] print:[zoom:var(--print-zoom)]',
        )}
        style={
          {
            '--sheet-min-h': `${PAPERS[settings.paper].minHeight}px`,
            // The page margins as padding. Printing zooms the sheet up to a full page, so they scale with it.
            '--pad-t': `${padding.top}px`,
            '--pad-r': `${padding.right}px`,
            '--pad-b': `${padding.bottom}px`,
            '--pad-l': `${padding.left}px`,
            '--print-zoom': printZoom(settings.paper),
          } as CSSProperties
        }
      >
        <SheetContent ref={contentRef} exam={exam} showKey={showKey} />
      </article>

      {paged && <PagedSheets exam={exam} showKey={showKey} pages={pages} />}
    </>
  )
}
