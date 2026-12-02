import { create } from 'zustand'
import { toMarkdown } from './markdown/serialize'
import { useExamStore } from './store'

/** How the live preview lays the paper out. Printing and exports always use the continuous sheet. */
export type PreviewMode = 'continuous' | 'paged'

/** Editor state that is not part of the exam itself (and so never saved or exported). */
interface UiStore {
  /** The test card that is expanded; one at a time. */
  openTestId: string | null
  showKey: boolean
  previewMode: PreviewMode
  /** The exam as Markdown the last time it was saved to or opened from a file; the exam differs from it when there are unsaved changes. */
  savedMarkdown: string
  setOpenTest: (id: string | null) => void
  setShowKey: (show: boolean) => void
  setPreviewMode: (mode: PreviewMode) => void
  markSaved: (markdown: string) => void
}

export const useUiStore = create<UiStore>()((set) => ({
  openTestId: useExamStore.getState().exam.tests[0]?.id ?? null,
  showKey: false,
  previewMode: 'continuous',
  // The exam we start with counts as saved: there is nothing to lose yet.
  savedMarkdown: toMarkdown(useExamStore.getState().exam),
  setOpenTest: (id) => set({ openTestId: id }),
  setShowKey: (showKey) => set({ showKey }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  markSaved: (savedMarkdown) => set({ savedMarkdown }),
}))

export const { setOpenTest, setShowKey, setPreviewMode, markSaved } = useUiStore.getState()
