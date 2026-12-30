'use client'

import Link from 'next/link'
import { ArrowLeft, FileDown } from 'lucide-react'
import { DocumentView, type DocumentToRender } from './document-view'

/**
 * A print page: the document at full size on a grey desk, with a toolbar
 * that never reaches the PDF. Opened directly, or loaded in a hidden frame
 * by PrintDocumentButton.
 */
export function PrintHost({ doc, backHref, backLabel }: { doc: DocumentToRender; backHref: string; backLabel: string }) {
  return (
    <div className="print-host min-h-screen bg-s-e9e9e7 print:min-h-0 print:bg-transparent">
      <style>{`
        @media screen { .print-host .doc-page { box-shadow: 0 2px 10px rgba(0,0,0,.12); } }
        @media print { .print-host { background: #fff !important; } }
      `}</style>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-l-ececea bg-s-ffffff px-4 py-3 print:hidden">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-i-8a8a87 transition hover:text-i-3e7a2e">
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-i-8a8a87 sm:block">
            In the print window, choose <strong>Save as PDF</strong>.
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
          >
            <FileDown className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>
      <div className="flex justify-center p-6 print:block print:p-0">
        <DocumentView doc={doc} />
      </div>
    </div>
  )
}
