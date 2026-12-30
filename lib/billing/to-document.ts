/**
 * Saved documents → what the print renderers draw. Used by the print pages
 * and the detail screens' previews, so both always show the same thing.
 * Plain functions: safe on either side.
 */

import type { ItemizedContent, ProposalContent } from '@/lib/billing/content'
import type { QuotationDetail } from '@/lib/actions/quotations'
import type { InvoiceDetail } from '@/lib/actions/invoices'
import type { PaymentStatement } from '@/lib/actions/billing'
import type { DocumentToRender } from '@/components/documents/document-view'

export function quotationDocument(q: QuotationDetail): DocumentToRender {
  if (q.kind === 'PROPOSAL') {
    return {
      type: 'proposal',
      data: {
        number: q.number,
        date: q.quotationDate,
        clientName: q.clientName,
        clientGstin: q.clientGstin,
        projectName: q.projectName,
        gstEnabled: q.gstEnabled,
        gstRate: q.gstRate,
        discountEnabled: q.discountEnabled && q.totals.discount > 0,
        area: q.projectArea ?? 0,
        areaUnit: q.areaUnit ?? 'Sq. Ft.',
        rate: q.areaRate ?? 0,
        totals: q.totals,
        content: q.content as ProposalContent,
      },
    }
  }
  return {
    type: 'itemized',
    data: {
      number: q.number,
      date: q.quotationDate,
      clientName: q.clientName,
      clientGstin: q.clientGstin,
      projectName: q.projectName,
      gstEnabled: q.gstEnabled,
      gstRate: q.gstRate,
      discountEnabled: q.discountEnabled && q.totals.discount > 0,
      items: q.items,
      totals: q.totals,
      content: q.content as ItemizedContent,
    },
  }
}

export function invoiceDocument(inv: InvoiceDetail): DocumentToRender {
  return {
    type: 'itemized',
    data: {
      number: inv.number,
      date: inv.invoiceDate,
      clientName: inv.clientName,
      clientGstin: inv.clientGstin,
      projectName: inv.projectName,
      gstEnabled: inv.gstEnabled,
      gstRate: inv.gstRate,
      discountEnabled: inv.discountEnabled && inv.totals.discount > 0,
      items: inv.items,
      totals: inv.totals,
      content: inv.content,
    },
  }
}

export function statementDocument(s: PaymentStatement): DocumentToRender {
  return {
    type: 'statement',
    data: {
      company: s.company,
      texts: s.texts,
      gstEnabled: s.gstEnabled,
      clientName: s.clientName,
      clientGstin: s.clientGstin,
      projectName: s.projectName,
      documentLabel: s.documentLabel,
      documentNumber: s.documentNumber,
      statementDate: s.statementDate,
      rows: s.rows,
    },
  }
}

/** The browser names a saved PDF after the page title. */
export const pdfTitle = (number: string, clientName: string, what?: string) =>
  [what, number, clientName].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ')
