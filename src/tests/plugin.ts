import type { ComponentType } from 'react'
import type { ItemBlock, ParseContext } from '@/exam/markdown/types'
import type { DocxBlock, DocxContext } from '@/export/docx-kit'
import type { Item, Test, TestType } from '@/exam/types'

export interface ItemEditorProps<I extends Item> {
  item: I
  /** 1-based position inside its test; used to give controls unique labels. */
  number: number
  onChange: (item: I) => void
}

export interface PrintProps<I extends Item> {
  test: Test
  /** `test.items`, narrowed to this plugin's item kind. */
  items: I[]
  /** Number printed beside the first item. */
  startNumber: number
  showKey: boolean
}

/**
 * One test type (CLAUDE.md §7). Adding a type means adding a module that
 * exports one of these and registering it — no existing code changes.
 */
export interface TestPlugin<I extends Item = Item> {
  type: TestType
  /** "Multiple Choice" — editor and tile labels. */
  label: string
  /** "MULTIPLE CHOICE" — printed in the test heading. */
  heading: string
  description: string
  /** Accessible name and placeholder of each item's question field. */
  questionLabel: string
  questionPlaceholder: string
  /** Directions a new test of this type starts with; the teacher can edit them. */
  defaultDirections: string
  defaultPointsPerItem: number
  blankItem: () => I
  /** The answer-entry controls for one item (below the question field). */
  ItemEditor?: ComponentType<ItemEditorProps<I>>
  /** The test's items as printed on the paper. */
  Print: ComponentType<PrintProps<I>>
  /** The same items as Word blocks (the exporter adds the test heading and directions). */
  toDocx: (props: PrintProps<I>, ctx: DocxContext) => DocxBlock[]

  // Papel Markdown (CLAUDE.md §6). The shared writer and parser handle the numbering, indentation,
  // escaping and the question text; a test type only describes what goes under its items.
  /** The question as written after its number, escaped. Defaults to the escaped `q`. */
  questionToMarkdown?: (item: I) => string
  /** The lines written under an item (choices, `Answer:`…); the writer indents them. */
  toMarkdown: (item: I) => string[]
  /** Builds an item from what the parser found under it, reporting anything off through `ctx`. */
  fromMarkdown: (block: ItemBlock, ctx: ParseContext) => I
  /** The test accepts `Extra:` lines (Matching decoys). */
  usesExtras?: boolean
}

/**
 * The registry holds plugins for many item kinds, so it stores them as
 * `TestPlugin<Item>`. This is the one place that widening happens; it is
 * sound because a test of type `t` only ever holds items of `t`'s kind
 * (enforced by `blankItem`, the editors, and the store).
 */
export function definePlugin<I extends Item>(plugin: TestPlugin<I>): TestPlugin {
  return plugin as unknown as TestPlugin
}
