'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ItemizedDocument, type ItemizedDocData } from './itemized-document'
import { ProposalDocument, type ProposalDocData } from './proposal-document'
import { StatementDocument, type StatementData } from './statement-document'

export type DocumentToRender =
  | { type: 'itemized'; data: ItemizedDocData }
  | { type: 'proposal'; data: ProposalDocData }
  | { type: 'statement'; data: StatementData }

/** A cheap fingerprint of the content: re-paginate whenever it changes. */
function layoutKeyOf(doc: DocumentToRender) {
  const json = JSON.stringify(doc)
  let h = 0
  for (let i = 0; i < json.length; i++) h = (h * 31 + json.charCodeAt(i)) | 0
  return `${doc.type}:${json.length}:${h}`
}

/** Whichever renderer the document needs, at print size. */
export function DocumentView({ doc }: { doc: DocumentToRender }) {
  const layoutKey = layoutKeyOf(doc)
  if (doc.type === 'itemized') return <ItemizedDocument data={doc.data} layoutKey={layoutKey} />
  if (doc.type === 'proposal') return <ProposalDocument data={doc.data} layoutKey={layoutKey} />
  return <StatementDocument data={doc.data} layoutKey={layoutKey} />
}

const A4_WIDTH_PX = (210 * 96) / 25.4

/**
 * Shrinks the A4 pages to fit the column they sit in, for the editor's live
 * preview and the detail screens. It's a transform, so what's measured and
 * paginated is still the real print size.
 */
export function ScaledDocument({ children, className = '' }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.5)
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return
    const update = () => {
      const s = Math.min(1, o.clientWidth / A4_WIDTH_PX)
      setScale(s)
      setHeight(i.offsetHeight * s)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(o)
    ro.observe(i)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={outer} className={`relative w-full overflow-hidden ${className}`} style={{ height: height ?? undefined }}>
      <div
        ref={inner}
        className="doc-preview"
        style={{ width: '210mm', transform: `scale(${scale})`, transformOrigin: 'top left', position: 'absolute', left: 0, top: 0 }}
      >
        <style>{`.doc-preview .doc-page { box-shadow: 0 1px 3px rgba(0,0,0,.12), 0 0 0 1px rgba(0,0,0,.04); }`}</style>
        {children}
      </div>
    </div>
  )
}
