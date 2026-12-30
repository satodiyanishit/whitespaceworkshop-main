'use client'

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { newTermId, type Company, type TemplateKind, type TermItem } from '@/lib/billing/content'

/**
 * Every printed text of a document, editable. Used twice: in Settings →
 * Documents for the global defaults, and in the document editor for one
 * document's own copy. Driven by a field list per template, so a text added
 * to a template only needs a line here.
 */

export const inputCls =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-2.5 py-1.5 text-[13px] text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const labelCls = 'mb-1 block text-xs text-i-7a7a77'

type Field =
  | { key: string; label: string; type: 'text' | 'textarea'; hint?: string }
  | { key: string; label: string; type: 'bool'; hint?: string }
  | { key: string; label: string; type: 'date' }
  | { key: string; label: string; type: 'terms'; titles: 'none' | 'line' | 'multi'; hint?: string }
  | { key: string; label: string; type: 'map'; names: Record<string, string> }

const DATE_FORMATS = ['DD / MM / YYYY', 'DD-MM-YYYY', 'DD/MM/YYYY', 'DD.MM.YYYY']

const ITEMIZED_LABEL_NAMES: Record<string, string> = {
  clientName: 'Client name',
  date: 'Date',
  projectName: 'Project name',
  gstin: 'GSTIN',
  documentNo: 'Document number',
  srNo: 'Sr. No. column',
  description: 'Description column',
  quantity: 'Quantity column',
  rate: 'Rate column',
  amount: 'Amount column',
  subtotal: 'Subtotal',
  gst: 'GST line ({rate} = rate)',
  discount: 'Discount line',
  total: 'Total',
  taxNote: 'Note under total (no GST)',
  termsHeading: 'Terms heading',
  paymentTermsHeading: 'Payment terms heading',
  bankHeading: 'Bank details heading',
  page: 'Page number ({page}, {pages})',
}

const FIELDS: Record<TemplateKind, Field[]> = {
  quotation: [
    { key: 'heading', label: 'Title', type: 'text' },
    { key: 'terms', label: 'Terms & conditions', type: 'terms', titles: 'line', hint: '{rate} prints the GST rate.' },
    { key: 'paymentTerms', label: 'Payment terms', type: 'terms', titles: 'none' },
    { key: 'thankYou', label: 'Thank-you line', type: 'text', hint: 'Above the footer. Leave blank to hide.' },
    { key: 'thankYouOnEveryPage', label: 'Thank-you on every page (otherwise the last page only)', type: 'bool' },
    { key: 'dateFormat', label: 'Date format', type: 'date' },
    { key: 'labels', label: 'Labels', type: 'map', names: ITEMIZED_LABEL_NAMES },
  ],
  invoice: [
    { key: 'heading', label: 'Title', type: 'text' },
    { key: 'terms', label: 'Terms & conditions', type: 'terms', titles: 'line', hint: '{rate} prints the GST rate.' },
    { key: 'paymentTerms', label: 'Payment terms', type: 'terms', titles: 'none', hint: 'Leave empty to leave the section out.' },
    { key: 'thankYou', label: 'Thank-you line', type: 'text', hint: 'Above the footer. Leave blank to hide.' },
    { key: 'thankYouOnEveryPage', label: 'Thank-you on every page (otherwise the last page only)', type: 'bool' },
    { key: 'dateFormat', label: 'Date format', type: 'date' },
    { key: 'labels', label: 'Labels', type: 'map', names: ITEMIZED_LABEL_NAMES },
  ],
  proposal: [
    { key: 'heading', label: 'Title', type: 'text' },
    { key: 'intro', label: 'Introduction', type: 'textarea' },
    { key: 'scopeLabel', label: 'Scope heading', type: 'textarea' },
    { key: 'scope', label: 'Scope of work', type: 'terms', titles: 'multi', hint: 'A new line in a title breaks it there.' },
    { key: 'feesLabel', label: 'Fees heading', type: 'textarea' },
    { key: 'areaLabel', label: 'Area label', type: 'text' },
    { key: 'rateLabel', label: 'Rate label', type: 'text' },
    { key: 'discountLabel', label: 'Discount label', type: 'text' },
    { key: 'gstLabel', label: 'GST label ({rate} = rate)', type: 'text' },
    { key: 'totalLabel', label: 'Total label', type: 'textarea' },
    { key: 'taxNote', label: 'Note under total', type: 'text', hint: 'Leave blank to hide.' },
    { key: 'scheduleLabel', label: 'Payment schedule heading', type: 'text' },
    { key: 'schedule', label: 'Payment schedule', type: 'terms', titles: 'none' },
    { key: 'termsLabel', label: 'Terms heading', type: 'textarea' },
    { key: 'terms', label: 'Terms & conditions', type: 'terms', titles: 'multi' },
    { key: 'timelineLabel', label: 'Timeline heading', type: 'text' },
    { key: 'timeline', label: 'Project timeline', type: 'textarea', hint: 'Leave blank to leave the section out.' },
    { key: 'acceptanceLabel', label: 'Acceptance heading', type: 'text' },
    { key: 'acceptanceText', label: 'Acceptance text', type: 'textarea' },
    { key: 'signatureLabels', label: 'Signature lines (one per line)', type: 'textarea' },
    { key: 'dateFormat', label: 'Date format', type: 'date' },
    {
      key: 'labels',
      label: 'Labels',
      type: 'map',
      names: { clientName: 'Client name', date: 'Date', projectName: 'Project name', gstin: 'GSTIN', documentNo: 'Document number', page: 'Page number ({page}, {pages})' },
    },
  ],
  statement: [
    { key: 'heading', label: 'Title', type: 'text' },
    { key: 'dateFormat', label: 'Date format', type: 'date' },
    {
      key: 'labels',
      label: 'Labels',
      type: 'map',
      names: {
        clientName: 'Client name',
        statementDate: 'Statement date',
        projectName: 'Project name',
        gstin: 'GSTIN',
        quotationNo: 'Quotation number',
        invoiceNo: 'Invoice number',
        srNo: 'Sr. No. column',
        date: 'Date column',
        mode: 'Payment mode column',
        received: 'Amount received column',
        balance: 'Balance due column',
        empty: 'When there are no payments',
        page: 'Page number ({page}, {pages})',
      },
    },
    {
      key: 'modes',
      label: 'Payment mode names',
      type: 'map',
      names: {
        CASH: 'Cash',
        UPI: 'UPI',
        BANK_TRANSFER: 'Bank transfer',
        SAVING_ACCOUNT: 'Saving account',
        CURRENT_ACCOUNT: 'Current account',
        CHEQUE: 'Cheque',
        OTHER: 'Other',
      },
    },
  ],
}

type Obj = Record<string, unknown>

export function TextsEditor({
  kind,
  value,
  onChange,
  idPrefix,
}: {
  kind: TemplateKind
  value: unknown
  onChange: (next: unknown) => void
  idPrefix: string
}) {
  const v = value as Obj
  const set = (key: string, next: unknown) => onChange({ ...v, [key]: next })

  return (
    <div className="space-y-4">
      {FIELDS[kind].map((f) => {
        const id = `${idPrefix}-${f.key}`
        if (f.type === 'text' || f.type === 'textarea') {
          const text = String(v[f.key] ?? '')
          return (
            <div key={f.key}>
              <label htmlFor={id} className={labelCls}>{f.label}</label>
              {f.type === 'text' ? (
                <input id={id} value={text} onChange={(e) => set(f.key, e.target.value)} className={inputCls} />
              ) : (
                <textarea id={id} rows={Math.min(8, Math.max(2, text.split('\n').length + 1))} value={text} onChange={(e) => set(f.key, e.target.value)} className={inputCls} />
              )}
              {f.hint && <p className="mt-1 text-[11.5px] text-i-9a9a97">{f.hint}</p>}
            </div>
          )
        }
        if (f.type === 'bool') {
          return (
            <label key={f.key} className="flex items-center gap-2 text-[13px] text-i-3a3a39">
              <input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} className="h-4 w-4 accent-s-2a2a29" />
              {f.label}
            </label>
          )
        }
        if (f.type === 'date') {
          const current = String(v[f.key] ?? DATE_FORMATS[0])
          return (
            <div key={f.key}>
              <label htmlFor={id} className={labelCls}>{f.label}</label>
              <select id={id} value={current} onChange={(e) => set(f.key, e.target.value)} className={inputCls}>
                {[...new Set([current, ...DATE_FORMATS])].map((d) => (
                  <option key={d} value={d}>{d.replace('DD', '31').replace('MM', '12').replace('YYYY', '2026')} ({d})</option>
                ))}
              </select>
            </div>
          )
        }
        if (f.type === 'terms') {
          return (
            <div key={f.key}>
              <div className={labelCls}>{f.label}</div>
              <TermList items={(v[f.key] as TermItem[]) ?? []} titles={f.titles} onChange={(items) => set(f.key, items)} idPrefix={id} />
              {f.hint && <p className="mt-1 text-[11.5px] text-i-9a9a97">{f.hint}</p>}
            </div>
          )
        }
        if (f.type !== 'map') return null
        const map = (v[f.key] as Obj) ?? {}
        return (
          <details key={f.key} className="rounded-lg border border-l-f1f1ef">
            <summary className="cursor-pointer select-none px-3 py-2 text-xs text-i-7a7a77">{f.label}</summary>
            <div className="grid gap-2.5 px-3 pb-3 sm:grid-cols-2">
              {Object.entries(f.names).map(([k, name]) => (
                <div key={k}>
                  <label htmlFor={`${id}-${k}`} className="mb-0.5 block text-[11px] text-i-9a9a97">{name}</label>
                  <input id={`${id}-${k}`} value={String(map[k] ?? '')} onChange={(e) => set(f.key, { ...map, [k]: e.target.value })} className={inputCls} />
                </div>
              ))}
            </div>
          </details>
        )
      })}
    </div>
  )
}

/** Bullets and titled rows: edit, add, remove, reorder, switch off. */
export function TermList({
  items,
  titles,
  onChange,
  idPrefix,
}: {
  items: TermItem[]
  titles: 'none' | 'line' | 'multi'
  onChange: (items: TermItem[]) => void
  idPrefix: string
}) {
  const patch = (i: number, p: Partial<TermItem>) => onChange(items.map((t, n) => (n === i ? { ...t, ...p } : t)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const btn = 'rounded p-1 text-i-9a9a97 transition hover:bg-s-f1f1ef hover:text-i-1f1f1e disabled:opacity-30'

  return (
    <div className="space-y-2">
      {items.map((t, i) => (
        <div key={t.id} className={`flex gap-2 rounded-lg border border-l-f1f1ef p-2 ${t.enabled ? '' : 'opacity-50'}`}>
          <input
            type="checkbox"
            checked={t.enabled}
            onChange={(e) => patch(i, { enabled: e.target.checked })}
            title={t.enabled ? 'Printed — untick to leave it out' : 'Left out — tick to print it'}
            aria-label="Print this item"
            className="mt-2 h-4 w-4 shrink-0 accent-s-2a2a29"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            {titles === 'line' && (
              <input value={t.title} onChange={(e) => patch(i, { title: e.target.value })} placeholder="Title (optional)" aria-label="Title" className={`${inputCls} font-medium`} />
            )}
            {titles === 'multi' && (
              <textarea rows={Math.max(1, t.title.split('\n').length)} value={t.title} onChange={(e) => patch(i, { title: e.target.value })} placeholder="Title" aria-label="Title" className={`${inputCls} font-medium`} />
            )}
            <textarea
              id={`${idPrefix}-${i}`}
              rows={Math.min(5, Math.max(1, Math.ceil(t.body.length / 70)))}
              value={t.body}
              onChange={(e) => patch(i, { body: e.target.value })}
              aria-label="Text"
              className={inputCls}
            />
          </div>
          <div className="flex shrink-0 flex-col">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={btn} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className={btn} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => onChange(items.filter((_, n) => n !== i))} className={`${btn} hover:text-i-c2413a`} aria-label="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, { id: newTermId(), title: '', body: '', enabled: true }])}
        className="flex items-center gap-1 text-xs text-i-7a7a77 transition hover:text-i-3e7a2e"
      >
        <Plus className="h-3.5 w-3.5" /> Add
      </button>
    </div>
  )
}

const COMPANY_FIELDS: { key: keyof Company; label: string; multi?: boolean; hint?: string }[] = [
  { key: 'nameLines', label: 'Studio name (one line per printed line)', multi: true },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'website', label: 'Website' },
  { key: 'address', label: 'Address', multi: true },
  { key: 'gstin', label: 'GSTIN', hint: 'Blank = not printed.' },
  { key: 'state', label: 'State (as printed, e.g. 24-Gujarat)', hint: 'Blank = not printed.' },
  { key: 'bankDetails', label: 'Bank details', multi: true, hint: 'Printed beside the totals when filled in.' },
]

export function CompanyEditor({ value, onChange, idPrefix }: { value: Company; onChange: (c: Company) => void; idPrefix: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {COMPANY_FIELDS.map((f) => {
        const id = `${idPrefix}-${f.key}`
        return (
          <div key={f.key} className={f.multi ? 'sm:col-span-2' : ''}>
            <label htmlFor={id} className={labelCls}>{f.label}</label>
            {f.multi ? (
              <textarea id={id} rows={Math.max(2, value[f.key].split('\n').length)} value={value[f.key]} onChange={(e) => onChange({ ...value, [f.key]: e.target.value })} className={inputCls} />
            ) : (
              <input id={id} value={value[f.key]} onChange={(e) => onChange({ ...value, [f.key]: e.target.value })} className={inputCls} />
            )}
            {f.hint && <p className="mt-1 text-[11.5px] text-i-9a9a97">{f.hint}</p>}
          </div>
        )
      })}
    </div>
  )
}
