'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw } from 'lucide-react'
import {
  resetDocumentSetting,
  saveCompanySettings,
  saveSequence,
  saveTemplateTexts,
  type DocumentSettings,
} from '@/lib/actions/document-settings'
import {
  DEFAULT_COMPANY,
  TEMPLATE_KEYS,
  TEMPLATE_TITLES,
  defaultTemplate,
  type Company,
  type CompanyIdentity,
  type ItemizedTexts,
  type ProposalTexts,
  type StatementTexts,
  type TemplateKey,
  type TemplateKind,
} from '@/lib/billing/content'
import { formatDateTime } from '@/lib/format'
import { Chip, Panel } from '@/components/ui/kit'
import { DocumentView, ScaledDocument, type DocumentToRender } from '@/components/documents/document-view'
import { CompanyEditor, TextsEditor, inputCls } from '@/components/modules/billing/texts-editor'

/**
 * Settings → Documents: the defaults every new document starts from. A
 * document copies them when it's created, so saving here never changes one
 * already made — that's said on the page, because it's the thing people ask.
 */

type Tab = 'company' | 'templates' | 'numbering'

const SAMPLE_ITEMS = [
  { title: 'Logo Design', description: '2 initial concepts, 2 revision rounds, final logo files', quantity: 1, unit: null, rate: 10000, amount: 10000 },
  { title: 'Visiting Card Design', description: '1 final design with print-ready file', quantity: 2, unit: null, rate: 1000, amount: 2000 },
]

function sampleDocument(key: TemplateKey, company: Company, texts: unknown): DocumentToRender {
  const [kind, identity] = key.split('.') as [TemplateKind, CompanyIdentity]
  const gst = identity === 'gst'
  const base = {
    number: kind === 'invoice' ? 'INV0001' : 'WSW0001',
    date: new Date().toISOString(),
    clientName: 'Sample Client',
    clientGstin: gst ? '24ABCDE1234F1Z5' : null,
    projectName: 'Sample Project',
    gstEnabled: gst,
    gstRate: 18,
  }
  if (kind === 'statement') {
    return {
      type: 'statement',
      data: {
        company,
        texts: texts as StatementTexts,
        gstEnabled: gst,
        clientName: base.clientName,
        clientGstin: base.clientGstin,
        projectName: base.projectName,
        documentLabel: 'invoice',
        documentNumber: 'INV0001',
        statementDate: base.date,
        rows: [
          { date: base.date, mode: 'UPI', amount: 6000, balance: gst ? 8160 : 6000 },
          { date: base.date, mode: 'BANK_TRANSFER', amount: 4000, balance: gst ? 4160 : 2000 },
        ],
      },
    }
  }
  if (kind === 'proposal') {
    const subtotal = 275000
    const gstAmt = gst ? subtotal * 0.18 : 0
    return {
      type: 'proposal',
      data: {
        ...base,
        discountEnabled: false,
        area: 5500,
        areaUnit: 'Sq. Ft.',
        rate: 50,
        totals: { subtotal, discount: 0, gst: gstAmt, total: subtotal + gstAmt },
        content: { company, texts: texts as ProposalTexts },
      },
    }
  }
  const gstAmt = gst ? 12000 * 0.18 : 0
  return {
    type: 'itemized',
    data: {
      ...base,
      discountEnabled: false,
      items: SAMPLE_ITEMS,
      totals: { subtotal: 12000, discount: 0, gst: gstAmt, total: 12000 + gstAmt },
      content: { company, texts: texts as ItemizedTexts },
    },
  }
}

function Saved({ at }: { at?: string }) {
  return (
    <span className="text-[11.5px] text-i-9a9a97">
      {at ? `Customised · saved ${formatDateTime(at)}` : 'Using the built-in defaults'}
    </span>
  )
}

export function DocumentSettingsView({ settings }: { settings: DocumentSettings }) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('templates')
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const [companies, setCompanies] = useState(settings.companies)
  const [templates, setTemplates] = useState(settings.templates)
  const [selected, setSelected] = useState<TemplateKey>('quotation.gst')
  const [sequences, setSequences] = useState(settings.sequences)

  function run(action: () => Promise<{ success: boolean; error?: string }>, ok: string, after?: () => void) {
    setMessage(null)
    startTransition(async () => {
      const r = await action()
      if (!r.success) return setMessage({ ok: false, text: r.error ?? 'That could not be saved.' })
      after?.()
      setMessage({ ok: true, text: ok })
      router.refresh()
    })
  }

  const [selKind, selIdentity] = selected.split('.') as [TemplateKind, CompanyIdentity]
  const preview = useMemo(
    () => sampleDocument(selected, companies[selIdentity], templates[selected]),
    [selected, companies, selIdentity, templates]
  )

  const note = (
    <p className="rounded-lg bg-s-fbf0d9 px-3.5 py-2.5 text-[12.5px] text-i-a9741c">
      Changes here apply to documents created from now on. A quotation or invoice already made keeps its own copy of these
      texts — edit that document to change it.
    </p>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip dark active={tab === 'templates'} onClick={() => setTab('templates')}>Templates</Chip>
        <Chip dark active={tab === 'company'} onClick={() => setTab('company')}>Studio details</Chip>
        <Chip dark active={tab === 'numbering'} onClick={() => setTab('numbering')}>Numbering</Chip>
        <span className="flex-1" />
        {message && (
          <span role="status" className={`text-[12.5px] ${message.ok ? 'text-i-3e7a2e' : 'text-i-c2413a'}`}>{message.text}</span>
        )}
      </div>

      {note}

      {tab === 'company' && (
        <div className="grid gap-4 xl:grid-cols-2">
          {(['gst', 'plain'] as const).map((id) => {
            const key = `company.${id}`
            return (
              <Panel
                key={id}
                title={id === 'gst' ? 'With GST' : 'Without GST'}
                action={<Saved at={settings.customised[key]} />}
              >
                <CompanyEditor value={companies[id]} onChange={(c) => setCompanies({ ...companies, [id]: c })} idPrefix={`co-${id}`} />
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      window.confirm('Reset these studio details to the built-in defaults?') &&
                      run(() => resetDocumentSetting(key), 'Reset to defaults.', () => setCompanies({ ...companies, [id]: DEFAULT_COMPANY[id] }))
                    }
                    className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] text-i-7a7a77 hover:text-i-1f1f1e disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                  <button type="button" disabled={pending} onClick={() => run(() => saveCompanySettings(id, companies[id]), 'Studio details saved.')} className="rounded-lg bg-s-2a2a29 px-4 py-1.5 text-[13px] font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
                    Save
                  </button>
                </div>
              </Panel>
            )
          })}
        </div>
      )}

      {tab === 'templates' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_KEYS.map((k) => (
              <Chip key={k} active={selected === k} onClick={() => setSelected(k)}>
                {TEMPLATE_TITLES[k]}
                {settings.customised[`template.${k}`] ? ' •' : ''}
              </Chip>
            ))}
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Panel title={TEMPLATE_TITLES[selected]} action={<Saved at={settings.customised[`template.${selected}`]} />}>
              <TextsEditor
                key={selected}
                kind={selKind}
                value={templates[selected]}
                onChange={(t) => setTemplates({ ...templates, [selected]: t })}
                idPrefix={`tpl-${selected}`}
              />
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    window.confirm(`Reset “${TEMPLATE_TITLES[selected]}” to the built-in texts?`) &&
                    run(() => resetDocumentSetting(`template.${selected}`), 'Reset to defaults.', () =>
                      setTemplates({ ...templates, [selected]: defaultTemplate(selKind, selIdentity) })
                    )
                  }
                  className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] text-i-7a7a77 hover:text-i-1f1f1e disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
                <button type="button" disabled={pending} onClick={() => run(() => saveTemplateTexts(selected, templates[selected]), 'Template saved.')} className="rounded-lg bg-s-2a2a29 px-4 py-1.5 text-[13px] font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
                  Save template
                </button>
              </div>
            </Panel>
            <div className="min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-110px)] xl:overflow-y-auto">
              <p className="mb-2 px-1 text-xs text-i-8a8a87">Preview with sample data</p>
              <ScaledDocument>
                <DocumentView doc={preview} />
              </ScaledDocument>
            </div>
          </div>
        </>
      )}

      {tab === 'numbering' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(['quotation', 'invoice'] as const).map((key) => {
            const s = sequences[key]
            const previewNumber = `${s.prefix}${String(s.nextNumber).padStart(s.padding, '0')}`
            return (
              <Panel key={key} title={key === 'quotation' ? 'Quotations and proposals' : 'Invoices'}>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor={`seq-${key}-p`} className="mb-1 block text-xs text-i-7a7a77">Prefix</label>
                    <input id={`seq-${key}-p`} value={s.prefix} onChange={(e) => setSequences({ ...sequences, [key]: { ...s, prefix: e.target.value } })} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor={`seq-${key}-n`} className="mb-1 block text-xs text-i-7a7a77">Next number</label>
                    <input id={`seq-${key}-n`} inputMode="numeric" value={s.nextNumber} onChange={(e) => setSequences({ ...sequences, [key]: { ...s, nextNumber: Number(e.target.value.replace(/\D/g, '')) || 0 } })} className={`${inputCls} tabular-nums`} />
                  </div>
                  <div>
                    <label htmlFor={`seq-${key}-d`} className="mb-1 block text-xs text-i-7a7a77">Digits</label>
                    <select id={`seq-${key}-d`} value={s.padding} onChange={(e) => setSequences({ ...sequences, [key]: { ...s, padding: Number(e.target.value) } })} className={inputCls}>
                      {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
                <p className="mt-3 text-[12.5px] text-i-7a7a77">
                  Next one will be <strong className="tabular-nums text-i-1f1f1e">{previewNumber}</strong>. Numbers already used are skipped.
                </p>
                <div className="mt-3 flex justify-end">
                  <button type="button" disabled={pending} onClick={() => run(() => saveSequence(s), 'Numbering saved.')} className="rounded-lg bg-s-2a2a29 px-4 py-1.5 text-[13px] font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
                    Save
                  </button>
                </div>
              </Panel>
            )
          })}
        </div>
      )}
    </div>
  )
}
