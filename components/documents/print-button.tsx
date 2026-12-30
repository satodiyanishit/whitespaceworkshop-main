'use client'

import { useState } from 'react'
import { FileDown, Loader2, Printer } from 'lucide-react'

/**
 * Prints a document without leaving the page: its print page loads in a
 * hidden iframe, and once the document has laid itself out (it marks
 * data-doc-ready) the browser's print window opens — "Save as PDF" there is
 * the download. If the frame doesn't land on the print page (an expired
 * session, say), the page opens in a new tab instead.
 */
export function PrintDocumentButton({
  url,
  label,
  variant = 'download',
  className,
}: {
  url: string
  /** Omit for an icon-only button (the tooltip then says what it does). */
  label?: string
  variant?: 'download' | 'print'
  className?: string
}) {
  const [busy, setBusy] = useState(false)

  function run() {
    if (busy) return
    setBusy(true)

    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    // In the layout (not display:none) so it renders and paginates fully.
    Object.assign(frame.style, {
      position: 'fixed', right: '0', bottom: '0', width: '210mm', height: '10px', border: '0', opacity: '0', pointerEvents: 'none',
    })

    const originalTitle = document.title
    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      document.title = originalTitle
      frame.remove()
      setBusy(false)
    }
    const fallback = () => {
      cleanup()
      window.open(url, '_blank', 'noopener')
    }

    frame.onload = async () => {
      const win = frame.contentWindow
      try {
        if (!win || !win.location.pathname.startsWith('/print/')) throw new Error('not the print page')
        // Wait for the pagination to settle (fonts in, pages packed).
        const started = Date.now()
        while (!win.document.querySelector('[data-doc-ready="true"]')) {
          if (Date.now() - started > 15_000) throw new Error('document never became ready')
          await new Promise((r) => setTimeout(r, 50))
        }
        // Browsers name the saved PDF after the page title.
        document.title = win.document.title
        win.addEventListener('afterprint', () => setTimeout(cleanup, 100), { once: true })
        win.focus()
        win.print()
        document.title = originalTitle
        // Safari returns from print() before the dialog closes; afterprint covers it.
        setTimeout(cleanup, 60_000)
      } catch {
        fallback()
      }
    }

    frame.src = url
    document.body.appendChild(frame)
  }

  const Icon = busy ? Loader2 : variant === 'print' ? Printer : FileDown
  const tooltip = label ?? (variant === 'print' ? 'Print' : 'Download PDF')

  return (
    <button type="button" onClick={run} disabled={busy} title={tooltip} aria-label={tooltip} className={className}>
      <Icon className={`h-4 w-4 shrink-0 ${busy ? 'animate-spin' : ''}`} />
      {label && <span>{busy ? 'Preparing…' : label}</span>}
    </button>
  )
}
