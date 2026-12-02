import { create } from 'zustand'
import { createId } from '@/lib/id'
import { PLUGINS } from '@/tests/registry'
import { DEFAULT_MARGINS, clampMargin } from './paper'
import { sampleExam } from './sample'
import type { Exam, ExamHeader, Item, PageMargins, PaperSize, Test, TestType } from './types'

interface ExamStore {
  exam: Exam

  /** Swaps in a whole exam (opening a file). */
  replaceExam: (exam: Exam) => void

  setHeader: (patch: Partial<ExamHeader>) => void
  setPaper: (paper: PaperSize) => void
  /** Changes one or more page margins (inches); values are kept within the allowed range. */
  setMargins: (patch: Partial<PageMargins>) => void
  resetMargins: () => void

  /** Appends a new test and returns its id. */
  addTest: (type: TestType) => string
  removeTest: (id: string) => void
  /** Moves a test up (-1) or down (+1). */
  moveTest: (id: string, delta: -1 | 1) => void
  updateTest: (id: string, patch: Partial<Pick<Test, 'directions' | 'pointsPerItem'>>) => void

  addItem: (testId: string) => void
  removeItem: (testId: string, index: number) => void
  updateItem: (testId: string, index: number, item: Item) => void
}

/** Applies `fn` to one test; every other test keeps its identity, so memoised cards skip re-rendering. */
function mapTest(exam: Exam, id: string, fn: (test: Test) => Test): Exam {
  return { ...exam, tests: exam.tests.map((t) => (t.id === id ? fn(t) : t)) }
}

export const useExamStore = create<ExamStore>()((set) => ({
  exam: sampleExam(),

  replaceExam: (exam) => set({ exam }),

  setHeader: (patch) => set((s) => ({ exam: { ...s.exam, header: { ...s.exam.header, ...patch } } })),
  setPaper: (paper) => set((s) => ({ exam: { ...s.exam, settings: { ...s.exam.settings, paper } } })),
  setMargins: (patch) =>
    set((s) => {
      const margins = { ...s.exam.settings.margins }
      for (const side of Object.keys(patch) as (keyof PageMargins)[]) margins[side] = clampMargin(patch[side] ?? margins[side])
      return { exam: { ...s.exam, settings: { ...s.exam.settings, margins } } }
    }),
  resetMargins: () =>
    set((s) => ({ exam: { ...s.exam, settings: { ...s.exam.settings, margins: { ...DEFAULT_MARGINS } } } })),

  addTest: (type) => {
    const plugin = PLUGINS[type]
    const test: Test = {
      id: createId(),
      type,
      directions: plugin.defaultDirections,
      pointsPerItem: plugin.defaultPointsPerItem,
      items: Array.from({ length: 3 }, () => plugin.blankItem()),
    }
    set((s) => ({ exam: { ...s.exam, tests: [...s.exam.tests, test] } }))
    return test.id
  },

  removeTest: (id) => set((s) => ({ exam: { ...s.exam, tests: s.exam.tests.filter((t) => t.id !== id) } })),

  moveTest: (id, delta) =>
    set((s) => {
      const tests = [...s.exam.tests]
      const from = tests.findIndex((t) => t.id === id)
      const to = from + delta
      if (from < 0 || to < 0 || to >= tests.length) return s
      ;[tests[from], tests[to]] = [tests[to], tests[from]]
      return { exam: { ...s.exam, tests } }
    }),

  updateTest: (id, patch) => set((s) => ({ exam: mapTest(s.exam, id, (t) => ({ ...t, ...patch })) })),

  addItem: (testId) =>
    set((s) => ({
      exam: mapTest(s.exam, testId, (t) => ({ ...t, items: [...t.items, PLUGINS[t.type].blankItem()] })),
    })),

  removeItem: (testId, index) =>
    set((s) => ({
      exam: mapTest(s.exam, testId, (t) => ({ ...t, items: t.items.filter((_, i) => i !== index) })),
    })),

  updateItem: (testId, index, item) =>
    set((s) => ({
      exam: mapTest(s.exam, testId, (t) => ({ ...t, items: t.items.map((it, i) => (i === index ? item : it)) })),
    })),
}))

// Actions never change, so components can import them directly instead of
// subscribing to them (and they can be called from event handlers without
// re-rendering anything).
export const {
  replaceExam,
  setHeader,
  setPaper,
  setMargins,
  resetMargins,
  addTest,
  removeTest,
  moveTest,
  updateTest,
  addItem,
  removeItem,
  updateItem,
} = useExamStore.getState()
