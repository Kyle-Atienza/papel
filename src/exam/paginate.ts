// Page breaks for the "Pages" preview.
//
// The sheet is laid out once as one long column (the same markup that prints).
// This reads where its unbreakable blocks sit and decides which page each one
// lands on, using the rules the print stylesheet gives the browser:
//   - an item (and the word box, the Matching columns…) never splits across pages;
//   - a test's heading and directions stay on the page with its first item.
// The browser's print engine has the final say, so a break can occasionally
// differ by one block; the exported PDF is the authority.

/** A block that must not be split, as a vertical range of the unbroken column. */
export interface Block {
  top: number
  bottom: number
}

/** The part of the unbroken column shown on one page. */
export interface PageSlice {
  start: number
  height: number
}

/**
 * Finds the unbreakable blocks inside the sheet's content element. Its direct
 * children are: the header, the student-info lines, the optional key banner,
 * then one `<section>` per test — heading, directions, then the items.
 */
export function measureBlocks(content: HTMLElement): Block[] {
  const origin = content.getBoundingClientRect().top
  const range = (...els: Element[]): Block => ({
    top: els[0].getBoundingClientRect().top - origin,
    bottom: els[els.length - 1].getBoundingClientRect().bottom - origin,
  })

  const blocks: Block[] = []
  const lead = [...content.children].filter((el) => el.tagName !== 'SECTION')
  if (lead.length > 0) blocks.push({ top: 0, bottom: range(...lead).bottom })

  for (const section of content.querySelectorAll(':scope > section')) {
    const [heading, directions, ...items] = section.children
    if (!heading || !directions) continue
    // The heading and directions travel with the first item (`break-after: avoid` in print).
    blocks.push(range(heading, items[0] ?? directions))
    for (const item of items.slice(1)) blocks.push(range(item))
  }
  return blocks
}

/** Fills pages top to bottom, starting a new one when the next block would not fit. */
export function paginate(blocks: Block[], pageHeight: number): PageSlice[] {
  const pages: PageSlice[] = []
  let start = 0
  let end = 0
  let filled = false

  for (const block of blocks) {
    if (filled && block.bottom - start > pageHeight) {
      pages.push({ start, height: end - start })
      start = block.top
      filled = false
    }
    // A block taller than a whole page cannot be kept together: let it run across pages.
    let top = Math.max(start, block.top)
    while (block.bottom - top > pageHeight) {
      pages.push({ start: top, height: pageHeight })
      top += pageHeight
      start = top
    }
    end = block.bottom
    filled = true
  }
  if (filled || pages.length === 0) pages.push({ start, height: Math.max(end - start, 0) })
  return pages
}

export function samePages(a: PageSlice[], b: PageSlice[]): boolean {
  return a.length === b.length && a.every((page, i) => page.start === b[i].start && page.height === b[i].height)
}
