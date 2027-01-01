'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { rupeeFont } from './fonts'

/**
 * Lays a document's content out over as many A4 pages as it needs.
 *
 * Each block (an item row, a term, a proposal row…) is rendered once,
 * hidden, at the real column width, and measured. Blocks are then packed
 * onto pages top to bottom; a block never splits, and a change of `group`
 * (items → terms) starts a new page, as in the studio's PDFs. Each page is
 * drawn by `renderPage`, which supplies the letterhead, title and footer.
 *
 * The root carries data-doc-ready once fonts are in and the layout has
 * settled, which the print button waits for before opening the dialog.
 */

export type FlowBlock = {
  key: string
  /** Blocks in a new group start on a new page. */
  group?: string
  /** firstOnPage lets a block drop its top spacing or repeat a label. */
  render: (ctx: { firstOnPage: boolean }) => ReactNode
}

export type PageFrame = {
  index: number
  count: number
  /** The group of the page's first block. */
  group?: string
  flow: ReactNode
}

const PX_PER_MM = 96 / 25.4

export function PagedDocument({
  blocks,
  layoutKey,
  flowTop,
  flowBottom,
  flowLeft = 15,
  flowWidth = 180,
  renderPage,
}: {
  blocks: FlowBlock[]
  /** Changes whenever the content does; triggers a re-measure. */
  layoutKey: string
  /** Where content starts on page `index`, in mm. */
  flowTop: (index: number) => number
  /** Where content must end on page `index`, in mm. */
  flowBottom: (index: number, isLast: boolean) => number
  flowLeft?: number
  flowWidth?: number
  renderPage: (frame: PageFrame) => ReactNode
}) {
  const measureRef = useRef<HTMLDivElement>(null)
  // Each page lists the indexes of the blocks on it — for the content it was
  // measured from (`key`). Content changes render once before the re-measure
  // runs, and a term removed or switched off shortens `blocks`, so a plan
  // from older content may point past the end; it's only used while it
  // still describes the current blocks.
  const [plan, setPlan] = useState<{ key: string; count: number; pages: number[][] } | null>(null)
  const [ready, setReady] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)

  useLayoutEffect(() => {
    let alive = true
    document.fonts.ready.then(() => alive && setFontsReady(true))
    return () => {
      alive = false
    }
  }, [])

  useLayoutEffect(() => {
    const root = measureRef.current
    if (!root || !fontsReady) return
    const heights = blocks.map((_, i) => {
      const rest = root.querySelector<HTMLElement>(`[data-m="${i}:0"]`)
      const first = root.querySelector<HTMLElement>(`[data-m="${i}:1"]`)
      return {
        rest: (rest?.offsetHeight ?? 0) / PX_PER_MM,
        first: (first?.offsetHeight ?? 0) / PX_PER_MM,
      }
    })
    const packed = pack(heights, blocks, flowTop, flowBottom)
    setPlan({ key: layoutKey, count: blocks.length, pages: packed })
    setReady(true)
    // flowTop/flowBottom/blocks are rebuilt every render; layoutKey is what
    // actually says the content changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, fontsReady])

  const current = plan && plan.key === layoutKey && plan.count === blocks.length
  const layout = current ? plan.pages : [blocks.map((_, i) => i)]

  return (
    <div className={`${rupeeFont.variable} doc-root`} data-doc-ready={ready && current ? 'true' : undefined}>
      <style>{DOC_CSS}</style>
      {/* Hidden measuring copy, at the real width. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        // Zero height + hidden overflow: the copy must not lengthen the page,
        // or the printout gains blank sheets.
        style={{ position: 'absolute', left: 0, top: 0, height: 0, overflow: 'hidden', visibility: 'hidden', width: `${flowWidth}mm` }}
      >
        {blocks.map((b, i) => (
          <div key={b.key}>
            <div data-m={`${i}:0`} style={{ display: 'flow-root', position: 'relative' }}>
              {b.render({ firstOnPage: false })}
            </div>
            <div data-m={`${i}:1`} style={{ display: 'flow-root', position: 'relative' }}>
              {b.render({ firstOnPage: true })}
            </div>
          </div>
        ))}
      </div>

      {layout.map((indexes, p) => (
        <div key={p} className="doc-sheet">
          {renderPage({
            index: p,
            count: layout.length,
            group: indexes.length ? blocks[indexes[0]].group : undefined,
            flow: (
              <div
                style={{
                  position: 'absolute',
                  left: `${flowLeft}mm`,
                  top: `${flowTop(p)}mm`,
                  width: `${flowWidth}mm`,
                }}
              >
                {indexes.map((i, n) => (
                  <div key={blocks[i].key} style={{ display: 'flow-root', position: 'relative' }}>
                    {blocks[i].render({ firstOnPage: n === 0 })}
                  </div>
                ))}
              </div>
            ),
          })}
        </div>
      ))}
    </div>
  )
}

function pack(
  heights: { rest: number; first: number }[],
  blocks: FlowBlock[],
  flowTop: (i: number) => number,
  flowBottom: (i: number, isLast: boolean) => number
): number[][] {
  // Tolerance for sub-pixel rounding in the measurements.
  const EPS = 0.2
  const run = (lastPageBottomRule: boolean) => {
    const pages: number[][] = [[]]
    let used = 0
    blocks.forEach((block, i) => {
      let page = pages[pages.length - 1]
      const p = pages.length - 1
      const groupChanged = page.length > 0 && blocks[page[0]].group !== block.group
      const h = page.length === 0 ? heights[i].first : heights[i].rest
      const capacity = flowBottom(p, false) - flowTop(p)
      if (page.length > 0 && (groupChanged || used + h > capacity + EPS)) {
        pages.push([])
        page = pages[pages.length - 1]
        used = heights[i].first
      } else {
        used += h
      }
      page.push(i)
    })
    if (!lastPageBottomRule) return pages
    // The last page may have less room (a footer only it carries): move its
    // tail to a fresh page until it fits.
    for (let guard = 0; guard < blocks.length; guard++) {
      const p = pages.length - 1
      const last = pages[p]
      const total = last.reduce((sum, i, n) => sum + (n === 0 ? heights[i].first : heights[i].rest), 0)
      if (total <= flowBottom(p, true) - flowTop(p) + EPS || last.length <= 1) break
      const moved: number[] = []
      let t = total
      while (last.length > 1 && t > flowBottom(p, true) - flowTop(p) + EPS) {
        const i = last.pop()!
        moved.unshift(i)
        t -= heights[i].rest
      }
      pages.push(moved)
    }
    return pages
  }
  return run(true)
}

/** Print setup shared by every document page. */
const DOC_CSS = `
.doc-root { font-family: var(--font-aspekta), var(--font-rupee), sans-serif; font-kerning: normal; }
.doc-root * { box-sizing: border-box; }
.doc-sheet + .doc-sheet { margin-top: 8mm; }
@media print {
  @page { size: A4; margin: 0; }
  html, body { background: #ffffff !important; margin: 0 !important; }
  .doc-sheet + .doc-sheet { margin-top: 0; }
  .doc-page { box-shadow: none !important; }
}
`
