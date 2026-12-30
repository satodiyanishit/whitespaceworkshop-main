'use client'

import Link from 'next/link'
import { useDeferredValue, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence } from 'motion/react'
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2, UserPlus } from 'lucide-react'
import { createQuotation, updateQuotation } from '@/lib/actions/quotations'
import { createInvoice, updateInvoice } from '@/lib/actions/invoices'
import type { EditorClient, EditorOptions, EditorService } from '@/lib/actions/billing'
import {
  blankLine,
  defaultProjectName,
  draftTotals,
  num,
  toInvoiceInput,
  toItemizedDocData,
  toProposalDocData,
  toQuotationInput,
  withClient,
  type DocKind,
  type DocumentDraft,
  type DraftLine,
} from '@/lib/billing/draft'
import { identityOf, type ItemizedContent, type ProposalContent, type TemplateKind } from '@/lib/billing/content'
import { paiseToNumber } from '@/lib/billing/money'
import { inrExact } from '@/lib/format'
import { useFormDraft } from '@/lib/use-form-draft'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { ClientForm, type SavedClient } from '@/components/modules/clients/client-form'
import { DocumentView, ScaledDocument, type DocumentToRender } from '@/components/documents/document-view'
import { CompanyEditor, TextsEditor, inputCls } from './texts-editor'
import { ServiceQuickForm } from './service-quick-form'

/**
 * Create or edit a quotation, proposal or invoice. The form is on the left;
 * on the right, the document exactly as it will print, updated as you type
 * and paginated the same way the PDF is.
 *
 * Totals shown here are worked out with the same functions the server uses,
 * and the server recomputes them anyway on save.
 */

type Mode = 'quotation' | 'invoice'

const label = 'mb-1 block text-xs text-i-7a7a77'

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-l-ececea bg-s-ffffff px-[18px] py-4">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="flex-1 text-sm font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px] text-i-3a3a39">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-s-2a2a29" />
      {children}
    </label>
  )
}

export function DocumentEditor({
  mode,
  kind,
  documentId,
  initial,
  options,
  backHref,
  lockClient = false,
  persistDraft = false,
}: {
  mode: Mode
  kind: DocKind
  /** Set when editing; blank for a new document. */
  documentId?: string
  initial: DocumentDraft
  options: EditorOptions
  backHref: string
  /** A converted invoice stays with its quotation's client. */
  lockClient?: boolean
  /** Keep an unsaved new document in this browser across refreshes. */
  persistDraft?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [clients, setClients] = useState<EditorClient[]>(options.clients)
  const [services, setServices] = useState<EditorService[]>(options.services)
  const [addingClient, setAddingClient] = useState(false)
  const [addingService, setAddingService] = useState(false)
  const [textsOpen, setTextsOpen] = useState(false)

  const draftKey = persistDraft ? `doc:new:${mode}:${kind}` : null
  const { values: draft, update, clear } = useFormDraft<DocumentDraft>(draftKey, initial)

  const templateKind: TemplateKind = mode === 'invoice' ? 'invoice' : kind === 'PROPOSAL' ? 'proposal' : 'quotation'
  const starter = options.starter[templateKind as 'quotation' | 'invoice' | 'proposal']
  const nextNumber = options.nextNumber[mode]
  const what = mode === 'invoice' ? 'invoice' : kind === 'PROPOSAL' ? 'proposal' : 'quotation'

  /* ------------------------------------------------------------ client -- */

  function applyClient(c: EditorClient | SavedClient) {
    update(withClient(draft, c))
  }

  /* -------------------------------------------------------------- GST --- */

  function setGst(on: boolean) {
    const from = starter[identityOf(draft.gstEnabled)]
    const to = starter[identityOf(on)]
    const content = draft.content as ItemizedContent | ProposalContent
    const textsUntouched = JSON.stringify(content.texts) === JSON.stringify(from.texts)
    const companyUntouched = JSON.stringify(content.company) === JSON.stringify(from.company)
    let texts = content.texts
    if (textsUntouched) {
      texts = to.texts
    } else if (
      window.confirm(
        `Use the ${on ? 'GST' : 'without-GST'} wording for this ${what}?\n\nOK switches the terms and labels to that template (your edits to this ${what}'s text are replaced). Cancel keeps the text as it is.`
      )
    ) {
      texts = to.texts
    }
    update({
      gstEnabled: on,
      // The studio prints a different name and GSTIN with and without GST.
      content: { company: companyUntouched ? to.company : { ...content.company, nameLines: to.company.nameLines, gstin: to.company.gstin, state: to.company.state }, texts } as DocumentDraft['content'],
    })
  }

  /* ------------------------------------------------------------ lines --- */

  const setLine = (i: number, patch: Partial<DraftLine>) =>
    update({ items: draft.items.map((l, n) => (n === i ? { ...l, ...patch } : l)) })

  function pickService(i: number, id: string, list = services) {
    const s = list.find((x) => x.id === id)
    const line = draft.items[i]
    if (!s) return setLine(i, { serviceId: null })
    setLine(i, {
      serviceId: s.id,
      title: s.name,
      description: line.description.trim() ? line.description : (s.description ?? ''),
      rate: s.defaultRate !== null ? String(s.defaultRate) : line.rate,
      unit: s.unit ?? line.unit,
    })
  }

  function moveLine(i: number, d: -1 | 1) {
    const j = i + d
    if (j < 0 || j >= draft.items.length) return
    const items = [...draft.items]
    ;[items[i], items[j]] = [items[j], items[i]]
    update({ items })
  }

  /* ---------------------------------------------------------- preview --- */

  const totals = draftTotals(draft, kind)
  const deferred = useDeferredValue(draft)
  const preview: DocumentToRender = useMemo(
    () =>
      kind === 'PROPOSAL'
        ? { type: 'proposal', data: toProposalDocData(deferred, nextNumber) }
        : { type: 'itemized', data: toItemizedDocData(deferred, nextNumber) },
    [deferred, kind, nextNumber]
  )

  /* ------------------------------------------------------------- save --- */

  function save() {
    setError(null)
    if (!draft.clientId) return setError('Choose a client first — or add one with “New client”.')
    startTransition(async () => {
      try {
        let result: { success: boolean; error?: string; id?: string }
        if (mode === 'quotation') {
          const input = toQuotationInput(draft, kind)
          result = documentId ? await updateQuotation(documentId, input) : await createQuotation(input)
        } else {
          const input = toInvoiceInput(draft)
          result = documentId ? await updateInvoice(documentId, input) : await createInvoice(input)
        }
        if (!result.success) return setError(result.error ?? 'That could not be saved.')
        clear()
        const id = documentId ?? result.id
        router.push(`/dashboard/${mode === 'invoice' ? 'invoices' : 'quotations'}/${id}`)
        router.refresh()
      } catch {
        setError('That could not be saved. Check your connection and try again.')
      }
    })
  }

  function resetTexts() {
    if (!window.confirm(`Reset this ${what}'s studio details and text to the current defaults from Settings → Documents?`)) return
    update({ content: starter[identityOf(draft.gstEnabled)] as DocumentDraft['content'] })
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name, hint: [c.companyName, c.gstin].filter(Boolean).join(' · ') || undefined }))
  const serviceOptions = services.map((s) => ({
    value: s.id,
    label: s.name,
    hint: s.defaultRate !== null ? `${inrExact(s.defaultRate)}${s.unit ? ` / ${s.unit}` : ''}` : undefined,
    group: s.category ?? undefined,
  }))

  const endLabel = mode === 'invoice' ? 'Due date' : 'Valid until'
  const content = draft.content as ItemizedContent | ProposalContent

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Document */}
        <Section title={documentId ? `Edit ${draft.number}` : `New ${what}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="doc-number" className={label}>Number</label>
              <input
                id="doc-number"
                value={draft.number}
                onChange={(e) => update({ number: e.target.value.trim() })}
                placeholder={documentId ? '' : `Next: ${nextNumber}`}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="doc-date" className={label}>Date</label>
              <input
                id="doc-date"
                type="date"
                value={draft.date}
                onChange={(e) =>
                  update({
                    date: e.target.value,
                    ...(draft.projectNameTouched ? {} : { projectName: defaultProjectName(e.target.value, draft.clientName) }),
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="doc-end" className={label}>{endLabel}</label>
              <input id="doc-end" type="date" value={draft.endDate} min={draft.date} onChange={(e) => update({ endDate: e.target.value })} className={inputCls} />
            </div>
          </div>
        </Section>

        {/* Client */}
        <Section
          title="Client"
          action={
            !lockClient && (
              <button type="button" onClick={() => setAddingClient(true)} className="flex items-center gap-1 text-xs text-i-7a7a77 transition hover:text-i-3e7a2e">
                <UserPlus className="h-3.5 w-3.5" /> New client
              </button>
            )
          }
        >
          <div className="space-y-3">
            <SearchableSelect
              value={draft.clientId}
              onChange={(id) => {
                const c = clients.find((x) => x.id === id)
                if (c) applyClient(c)
              }}
              options={clientOptions}
              placeholder="Choose a client…"
              ariaLabel="Client"
              disabled={lockClient}
            />
            {draft.clientId && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="doc-cname" className={label}>Name as printed</label>
                  <input
                    id="doc-cname"
                    value={draft.clientName}
                    onChange={(e) =>
                      update({
                        clientName: e.target.value,
                        ...(draft.projectNameTouched ? {} : { projectName: defaultProjectName(draft.date, e.target.value) }),
                      })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="doc-cgstin" className={label}>GSTIN</label>
                  <input id="doc-cgstin" value={draft.clientGstin} maxLength={15} onChange={(e) => update({ clientGstin: e.target.value.toUpperCase() })} placeholder="Optional" className={`${inputCls} uppercase tabular-nums placeholder:normal-case`} />
                </div>
                <div>
                  <label htmlFor="doc-cphone" className={label}>Phone</label>
                  <input id="doc-cphone" value={draft.clientPhone} onChange={(e) => update({ clientPhone: e.target.value })} className={inputCls} />
                </div>
                <details className="sm:col-span-2">
                  <summary className="cursor-pointer select-none text-xs text-i-8a8a87">Address, state and place of supply</summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="doc-caddr" className={label}>Address</label>
                      <textarea id="doc-caddr" rows={2} value={draft.clientAddress} onChange={(e) => update({ clientAddress: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="doc-cemail" className={label}>Email</label>
                      <input id="doc-cemail" value={draft.clientEmail} onChange={(e) => update({ clientEmail: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="doc-cstate" className={label}>State</label>
                      <input id="doc-cstate" value={draft.clientState} onChange={(e) => update({ clientState: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="doc-ccode" className={label}>State code</label>
                      <input id="doc-ccode" value={draft.clientStateCode} onChange={(e) => update({ clientStateCode: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="doc-cpos" className={label}>Place of supply</label>
                      <input id="doc-cpos" value={draft.placeOfSupply} onChange={(e) => update({ placeOfSupply: e.target.value })} className={inputCls} />
                    </div>
                  </div>
                  <p className="mt-2 text-[11.5px] text-i-9a9a97">
                    These are copied onto this {what}; changing them here doesn’t change the client’s record.
                  </p>
                </details>
              </div>
            )}
          </div>
        </Section>

        {/* Project */}
        <Section title="Project">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="doc-project" className={label}>Project name</label>
              <input id="doc-project" value={draft.projectName} onChange={(e) => update({ projectName: e.target.value, projectNameTouched: true })} placeholder="2701 - Client name" className={inputCls} />
            </div>
            <div>
              <label htmlFor="doc-ref" className={label}>Referred by</label>
              <input id="doc-ref" value={draft.reference} onChange={(e) => update({ reference: e.target.value })} placeholder="Blank = direct client" className={inputCls} />
            </div>
            {mode === 'quotation' && (
              <div className="sm:col-span-2">
                <label htmlFor="doc-pdesc" className={label}>Internal notes</label>
                <textarea id="doc-pdesc" rows={2} value={draft.projectDescription} onChange={(e) => update({ projectDescription: e.target.value })} placeholder="Not printed" className={inputCls} />
              </div>
            )}
          </div>
        </Section>

        {/* Lines or area pricing */}
        {kind === 'ITEMIZED' ? (
          <Section
            title="Line items"
            action={
              <button type="button" onClick={() => setAddingService(true)} className="flex items-center gap-1 text-xs text-i-7a7a77 transition hover:text-i-3e7a2e">
                <Plus className="h-3.5 w-3.5" /> New service
              </button>
            }
          >
            <div className="space-y-2.5">
              {draft.items.map((line, i) => (
                <div key={line.key} className="rounded-xl border border-l-f1f1ef p-2.5">
                  <div className="flex items-start gap-2">
                    <span className="mt-1.5 w-5 shrink-0 text-right text-xs tabular-nums text-i-9a9a97">{i + 1}</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex gap-2">
                        <SearchableSelect
                          value={line.serviceId ?? ''}
                          onChange={(id) => pickService(i, id)}
                          options={serviceOptions}
                          emptyLabel="No service"
                          placeholder="Service (optional)"
                          ariaLabel={`Service for line ${i + 1}`}
                          className="w-48 shrink-0"
                        />
                        <input value={line.title} onChange={(e) => setLine(i, { title: e.target.value })} placeholder="Title" aria-label={`Title of line ${i + 1}`} className={`${inputCls} font-medium`} />
                      </div>
                      <textarea
                        rows={Math.max(1, line.description.split('\n').length)}
                        value={line.description}
                        onChange={(e) => setLine(i, { description: e.target.value })}
                        placeholder="Description (optional)"
                        aria-label={`Description of line ${i + 1}`}
                        className={inputCls}
                      />
                      <div className="grid grid-cols-[1fr_1fr_1.4fr_1.4fr] gap-2">
                        <input inputMode="decimal" value={line.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} placeholder="Qty" aria-label={`Quantity of line ${i + 1}`} className={`${inputCls} tabular-nums`} />
                        <input value={line.unit} onChange={(e) => setLine(i, { unit: e.target.value })} placeholder="Unit" aria-label={`Unit of line ${i + 1}`} className={inputCls} />
                        <input inputMode="decimal" value={line.rate} onChange={(e) => setLine(i, { rate: e.target.value })} placeholder="Rate ₹" aria-label={`Rate of line ${i + 1}`} className={`${inputCls} tabular-nums`} />
                        <div className="flex items-center justify-end px-1 text-[13px] font-medium tabular-nums">
                          {inrExact(paiseToNumber(totals.lineAmounts[i] ?? 0))}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col">
                      <button type="button" onClick={() => moveLine(i, -1)} disabled={i === 0} aria-label="Move up" className="rounded p-1 text-i-9a9a97 hover:bg-s-f1f1ef disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => moveLine(i, 1)} disabled={i === draft.items.length - 1} aria-label="Move down" className="rounded p-1 text-i-9a9a97 hover:bg-s-f1f1ef disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => update({ items: draft.items.filter((_, n) => n !== i) })} disabled={draft.items.length === 1} aria-label="Remove line" className="rounded p-1 text-i-9a9a97 hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-30"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => update({ items: [...draft.items, blankLine()] })} className="flex items-center gap-1 text-[13px] text-i-7a7a77 transition hover:text-i-3e7a2e">
                <Plus className="h-4 w-4" /> Add line
              </button>
            </div>
          </Section>
        ) : (
          <Section title="Fees">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="doc-area" className={label}>Project area</label>
                <input id="doc-area" inputMode="decimal" value={draft.projectArea} onChange={(e) => update({ projectArea: e.target.value })} className={`${inputCls} tabular-nums`} />
              </div>
              <div>
                <label htmlFor="doc-unit" className={label}>Unit</label>
                <input id="doc-unit" value={draft.areaUnit} onChange={(e) => update({ areaUnit: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="doc-arate" className={label}>Rate per unit (₹)</label>
                <input id="doc-arate" inputMode="decimal" value={draft.areaRate} onChange={(e) => update({ areaRate: e.target.value })} className={`${inputCls} tabular-nums`} />
              </div>
            </div>
          </Section>
        )}

        {/* Pricing */}
        <Section title="GST and discount">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Toggle checked={draft.gstEnabled} onChange={setGst}>Charge GST</Toggle>
              {draft.gstEnabled && (
                <label className="flex items-center gap-1.5 text-[13px] text-i-7a7a77">
                  at
                  <input inputMode="decimal" value={draft.gstRate} onChange={(e) => update({ gstRate: e.target.value })} aria-label="GST rate" className={`${inputCls} w-16 tabular-nums`} />%
                </label>
              )}
              <span className="text-[11.5px] text-i-9a9a97">
                {draft.gstEnabled ? 'Prints as White Space Workshop, with GSTIN.' : 'Prints as The WS Workshop, without GST.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Toggle checked={draft.discountEnabled} onChange={(v) => update({ discountEnabled: v })}>Discount</Toggle>
              {draft.discountEnabled && (
                <>
                  <select value={draft.discountType} onChange={(e) => update({ discountType: e.target.value as 'PERCENT' | 'AMOUNT' })} aria-label="Discount type" className={`${inputCls} w-auto`}>
                    <option value="AMOUNT">₹ amount</option>
                    <option value="PERCENT">% of subtotal</option>
                  </select>
                  <input inputMode="decimal" value={draft.discountValue} onChange={(e) => update({ discountValue: e.target.value })} aria-label="Discount" className={`${inputCls} w-28 tabular-nums`} />
                  <span className="text-[11.5px] text-i-9a9a97">Taken off before GST.</span>
                </>
              )}
            </div>
            <dl className="ml-auto max-w-xs space-y-1 border-t border-l-f1f1ef pt-3 text-[13px] tabular-nums">
              <div className="flex justify-between"><dt className="text-i-7a7a77">Subtotal</dt><dd>{inrExact(paiseToNumber(totals.subtotal))}</dd></div>
              {draft.discountEnabled && (
                <div className="flex justify-between"><dt className="text-i-7a7a77">Discount</dt><dd>− {inrExact(paiseToNumber(totals.discount))}</dd></div>
              )}
              {draft.gstEnabled && (
                <>
                  <div className="flex justify-between"><dt className="text-i-7a7a77">Taxable</dt><dd>{inrExact(paiseToNumber(totals.taxable))}</dd></div>
                  <div className="flex justify-between"><dt className="text-i-7a7a77">GST @ {num(draft.gstRate)}%</dt><dd>{inrExact(paiseToNumber(totals.gst))}</dd></div>
                </>
              )}
              <div className="flex justify-between border-t border-l-f1f1ef pt-1 font-medium"><dt>Total</dt><dd>{inrExact(paiseToNumber(totals.total))}</dd></div>
            </dl>
          </div>
        </Section>

        {/* Texts */}
        <Section
          title="Studio details and text"
          action={
            <div className="flex items-center gap-3">
              <button type="button" onClick={resetTexts} className="flex items-center gap-1 text-xs text-i-7a7a77 transition hover:text-i-3e7a2e">
                <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
              </button>
              <button type="button" onClick={() => setTextsOpen((o) => !o)} className="text-xs text-i-7a7a77 transition hover:text-i-3e7a2e">
                {textsOpen ? 'Hide' : 'Edit'}
              </button>
            </div>
          }
        >
          {textsOpen ? (
            <div className="space-y-5">
              <CompanyEditor value={content.company} onChange={(company) => update({ content: { ...content, company } as DocumentDraft['content'] })} idPrefix="doc-co" />
              <div className="border-t border-l-f1f1ef pt-4">
                <TextsEditor kind={templateKind} value={content.texts} onChange={(texts) => update({ content: { ...content, texts } as DocumentDraft['content'] })} idPrefix="doc-tx" />
              </div>
            </div>
          ) : (
            <p className="text-[12.5px] text-i-8a8a87">
              Terms, headings and studio details for this {what} only. The defaults for new documents live in Settings → Documents.
            </p>
          )}
        </Section>

        {error && (
          <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>
        )}

        <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-2 rounded-xl bg-s-f7f7f6/90 px-1 py-2 backdrop-blur">
          {persistDraft && (
            <button
              type="button"
              onClick={() => window.confirm('Discard this unsaved draft?') && (clear(), router.refresh())}
              className="mr-auto text-xs text-i-8a8a87 transition hover:text-i-c2413a"
            >
              Discard draft
            </button>
          )}
          <Link href={backHref} className="rounded-lg border border-l-ececea bg-s-ffffff px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6">
            Cancel
          </Link>
          <button type="button" onClick={save} disabled={pending} className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
            {pending ? 'Saving…' : documentId ? 'Save changes' : `Create ${what}`}
          </button>
        </div>
      </div>

      {/* Live preview */}
      <div className="min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-110px)] xl:overflow-y-auto xl:rounded-2xl xl:pb-4">
        <div className="mb-2 flex items-center justify-between px-1 text-xs text-i-8a8a87">
          <span>Preview — as it will print</span>
        </div>
        <ScaledDocument>
          <DocumentView doc={preview} />
        </ScaledDocument>
      </div>

      <AnimatePresence>
        {addingClient && (
          <ClientForm
            showBilling
            onClose={() => setAddingClient(false)}
            onSaved={(c) => {
              setClients((list) => [...list, c].sort((a, b) => a.name.localeCompare(b.name)))
              applyClient(c)
            }}
          />
        )}
        {addingService && (
          <ServiceQuickForm
            onClose={() => setAddingService(false)}
            onSaved={(s) => {
              const list = [...services, s].sort((a, b) => a.name.localeCompare(b.name))
              setServices(list)
              // Fill the last empty line, or add one.
              const target = draft.items.findIndex((l) => !l.serviceId && !l.title.trim())
              if (target >= 0) pickService(target, s.id, list)
              else {
                update({
                  items: [
                    ...draft.items,
                    { ...blankLine(), serviceId: s.id, title: s.name, description: s.description ?? '', rate: s.defaultRate !== null ? String(s.defaultRate) : '', unit: s.unit ?? '' },
                  ],
                })
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
