'use client'

import { Fragment } from 'react'

import type { ProposalContent, TermItem } from '@/lib/billing/content'
import { fill } from '@/lib/billing/content'
import { printAmount, printDate, printMoney, printQuantity } from '@/lib/billing/print-format'
import { PagedDocument, type FlowBlock } from './paged'
import {
  A4Page,
  BOX,
  baselineOffset,
  Footer,
  Hairline,
  GREY,
  InfoBlock,
  INK,
  Letterhead,
  mm,
  PT,
  RULE,
  TitleBlock,
} from './primitives'

/**
 * The interior / architect proposal — INTERIOR-ARCHITECT-PROPOSAL.pdf.
 *
 * Page 1 has the title, client block and introduction; every page after
 * starts straight under the letterhead. Content is sections (Scope of Work,
 * Fees, Terms, Timeline, Acceptance) of rows: a label column, a title
 * column and a justified body column, rows split by short rules and
 * sections by full-width ones. A section running onto a new page repeats
 * its label there, as the PDF does.
 */

export type ProposalDocData = {
  number: string
  date: Date | string
  clientName: string
  clientGstin: string | null
  projectName: string | null
  gstEnabled: boolean
  gstRate: number
  discountEnabled: boolean
  area: number
  areaUnit: string
  /** Rupees per unit. */
  rate: number
  totals: { subtotal: number; discount: number; gst: number; total: number }
  content: ProposalContent
}

const TITLE_RULE = 91.29
const FIRST_FLOW = 118
const NEXT_FLOW = 53.14
const LINE = 4.23
const B10 = baselineOffset(LINE, 10)
const DESC = LINE - B10
const HAIR = 0.25 * PT

/** Row rhythm per section, from the PDF: rule → baseline, last line → rule. */
const RHYTHM = {
  scope: { top: 10.57, bottom: 8.5, minLines: 1 },
  // Terms rows keep room for three body lines, as the PDF does. Its gap
  // under a row varies 6.99–7.79 mm (fixed-height text frames); 7.55 keeps
  // every row within ~0.8 mm of it.
  terms: { top: 9.98, bottom: 7.55, minLines: 3 },
}
const SECTION_TOP = 13.65
const SECTION_GAP = 15.23
const PAGE_TOP = 15.68
/** Intro's last line → the rule opening Scope of Work. */
const INTRO_GAP = 10.77

/** The justified column runs 90.28 → 195.72 mm in the PDF, past the margin. */
const BODY_W = 105.44

const body10 = { fontSize: '10pt', lineHeight: mm(LINE), fontWeight: 350 } as const

export function ProposalDocument({ data, layoutKey }: { data: ProposalDocData; layoutKey: string }) {
  const { texts, company } = data.content
  const vars = { rate: trimRate(data.gstRate) }
  const blocks: FlowBlock[] = []

  const hasIntro = Boolean(texts.intro.trim())
  if (hasIntro) {
    blocks.push({ key: 'intro', render: () => <Intro text={texts.intro} /> })
  }

  const sectionRows = (key: 'scope' | 'terms', label: string, rows: TermItem[]) => {
    const list = rows.filter((r) => r.enabled && (r.title.trim() || r.body.trim()))
    list.forEach((row, i) =>
      blocks.push({
        key: `${key}${row.id}${i}`,
        render: ({ firstOnPage }) => (
          <SectionRow
            label={label}
            title={fill(row.title, vars)}
            body={fill(row.body, vars)}
            rhythm={RHYTHM[key]}
            sectionFirst={i === 0}
            firstOnPage={firstOnPage}
            gapAbove={i === 0 && key === 'scope' && hasIntro ? INTRO_GAP : undefined}
          />
        ),
      })
    )
  }

  sectionRows('scope', texts.scopeLabel, texts.scope)
  blocks.push({ key: 'fees', render: ({ firstOnPage }) => <Fees data={data} firstOnPage={firstOnPage} vars={vars} /> })
  const schedule = texts.schedule.filter((s) => s.enabled && s.body.trim())
  if (schedule.length) {
    blocks.push({
      key: 'schedule',
      render: ({ firstOnPage }) => (
        <Schedule label={texts.scheduleLabel} lines={schedule.map((s) => fill(s.body, vars))} firstOnPage={firstOnPage} />
      ),
    })
  }
  sectionRows('terms', texts.termsLabel, texts.terms)
  if (texts.timeline.trim()) {
    blocks.push({
      key: 'timeline',
      render: ({ firstOnPage }) => (
        <Wide label={texts.timelineLabel} body={fill(texts.timeline, vars)} firstOnPage={firstOnPage} gapAbove={12.31} />
      ),
    })
  }
  blocks.push({
    key: 'acceptance',
    render: ({ firstOnPage }) => (
      <Wide
        label={texts.acceptanceLabel}
        body={texts.acceptanceText}
        firstOnPage={firstOnPage}
        gapAbove={texts.timeline.trim() ? 16.46 : 12.31}
        signatures={texts.signatureLabels.split('\n').map((s) => s.trim()).filter(Boolean)}
      />
    ),
  })

  return (
    <PagedDocument
      blocks={blocks}
      layoutKey={layoutKey}
      flowTop={(i) => (i === 0 ? FIRST_FLOW : NEXT_FLOW)}
      flowBottom={() => 278}
      renderPage={({ index, count, flow }) => (
        <A4Page last={index === count - 1}>
          <Letterhead company={company} />
          {index === 0 && (
            <>
              <TitleBlock heading={texts.heading} size={61.98} baseline={80.2} ruleY={TITLE_RULE} />
              <InfoBlock
                top={TITLE_RULE}
                rows={[
                  [
                    { label: texts.labels.clientName, value: data.clientName },
                    data.gstEnabled && data.clientGstin
                      ? { label: texts.labels.gstin, value: data.clientGstin }
                      : { label: data.projectName ? texts.labels.projectName : '', value: data.projectName ?? '' },
                  ],
                  [
                    { label: texts.labels.date, value: printDate(data.date, texts.dateFormat) },
                    { label: texts.labels.documentNo, value: data.number },
                  ],
                ]}
              />
            </>
          )}
          {flow}
          <Footer pageLabel={fill(texts.labels.page, { page: index + 1, pages: count })} />
        </A4Page>
      )}
    />
  )
}

function trimRate(rate: number) {
  return Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)))
}

function FullRule() {
  return <Hairline />
}

function RowRule() {
  return <Hairline style={{ marginLeft: mm(30.13), width: mm(149.87) }} />
}

function Label({ text, baselineTop, width = 28 }: { text: string; baselineTop: number; width?: number }) {
  const pitch = 4.66
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: mm(baselineTop - baselineOffset(pitch, 11)),
        width: mm(width),
        fontSize: '11pt',
        lineHeight: mm(pitch),
        fontWeight: 300,
        color: GREY,
        whiteSpace: 'pre-line',
      }}
    >
      {text}
    </div>
  )
}

function Intro({ text }: { text: string }) {
  return (
    <div style={{ paddingTop: mm(127.15 - B10 - FIRST_FLOW) }}>
      <div style={{ marginLeft: mm(30.88), width: mm(149.9), ...body10, color: GREY, textAlign: 'justify', whiteSpace: 'pre-line' }}>{text}</div>
    </div>
  )
}

function SectionRow({
  label,
  title,
  body,
  rhythm,
  sectionFirst,
  firstOnPage,
  gapAbove,
}: {
  label: string
  title: string
  body: string
  rhythm: { top: number; bottom: number; minLines: number }
  sectionFirst: boolean
  firstOnPage: boolean
  /** Space between the previous block's last line and this row's rule. */
  gapAbove?: number
}) {
  const top = firstOnPage ? PAGE_TOP : sectionFirst ? SECTION_TOP : rhythm.top
  const showLabel = sectionFirst || firstOnPage
  // The space under the previous row is drawn here, above this row's rule,
  // so a row at the foot of a page doesn't carry space nothing follows.
  const above = gapAbove ?? (sectionFirst ? SECTION_GAP : rhythm.bottom)
  return (
    <div style={{ position: 'relative', paddingTop: firstOnPage ? 0 : mm(above - DESC) }}>
      {!firstOnPage && (sectionFirst ? <FullRule /> : <RowRule />)}
      <div style={{ position: 'relative', paddingTop: mm(top - B10) }}>
        {/* A repeated label sits 0.6 mm under the row's first line in the PDF. */}
        {showLabel && <Label text={label} baselineTop={top + (firstOnPage ? 0.6 : 0)} />}
        <div style={{ display: 'flex', minHeight: mm(rhythm.minLines * LINE) }}>
          <div style={{ marginLeft: mm(30.01), width: mm(43), flex: 'none', ...body10, color: INK, whiteSpace: 'pre-line' }}>{title}</div>
          <div style={{ marginLeft: mm(2.27), width: mm(BODY_W), flex: 'none', ...body10, color: GREY, textAlign: 'justify', whiteSpace: 'pre-line' }}>
            {body}
          </div>
        </div>
      </div>
    </div>
  )
}

function Fees({ data, firstOnPage, vars }: { data: ProposalDocData; firstOnPage: boolean; vars: Record<string, string> }) {
  const T = data.content.texts
  const rows: [string, string][] = []
  if (data.discountEnabled && data.totals.discount > 0) rows.push([T.discountLabel, printAmount(data.totals.discount)])
  if (data.gstEnabled) rows.push([fill(T.gstLabel, vars), printMoney(data.totals.gst)])
  const pair = (label: string, value: string, y: number, weight = 350) => (
    <div style={{ position: 'absolute', left: 0, right: 0, top: mm(y - B10), ...body10 }}>
      <span style={{ position: 'absolute', left: mm(30.01) }}>{label}</span>
      <span style={{ position: 'absolute', left: mm(75.28), fontWeight: weight }}>{value}</span>
    </div>
  )
  // Positions below the section's rule (or the page top), from the PDF.
  const ruleY = 41.69
  const rowsY = rows.map((_, i) => ruleY + 7.01 + i * 6.35)
  const boxTop = (rows.length ? rowsY[rowsY.length - 1] : ruleY) + 6.96
  const boxH = 15.4
  const note = data.gstEnabled ? '' : T.taxNote.trim()
  const unit = data.areaUnit || 'Sq. Ft.'
  // On a fresh page the label sits at the page's first baseline.
  const base = firstOnPage ? PAGE_TOP - 11.52 : 0

  return (
    <div style={{ position: 'relative', paddingTop: firstOnPage ? 0 : mm(SECTION_GAP - DESC) }}>
      {!firstOnPage && <FullRule />}
      <div style={{ position: 'relative', height: mm(base + boxTop + boxH) }}>
        <Label text={T.feesLabel} baselineTop={base + 11.52} width={40} />
        {pair(T.areaLabel, `${printQuantity(data.area)} ${unit}`, base + 28.48)}
        {pair(T.rateLabel, `${printMoney(data.rate)} / ${unit}`, base + 34.83)}
        <Hairline style={{ position: 'absolute', left: mm(30.13), width: mm(149.87), top: mm(base + ruleY) }} />
        {rows.map(([label, value], i) => (
          <Fragment key={label}>{pair(label, value, base + rowsY[i])}</Fragment>
        ))}
        <div
          style={{
            position: 'absolute',
            left: mm(30.08),
            right: 0,
            top: mm(base + boxTop),
            height: mm(boxH),
            background: BOX,
            printColorAdjust: 'exact',
            WebkitPrintColorAdjust: 'exact',
          }}
        >
          <div style={{ position: 'absolute', left: mm(2), top: mm(6.83 - B10), ...body10, whiteSpace: 'pre-line', lineHeight: mm(4.24) }}>
            {T.totalLabel}
          </div>
          <div style={{ position: 'absolute', left: mm(45.2), top: mm(6.91 - B10), ...body10, fontWeight: 500 }}>
            {printMoney(data.totals.total)}
          </div>
          {note && (
            <div style={{ position: 'absolute', left: mm(45.2), top: mm(10.58 - 1.1 * 7 * PT), fontSize: '7pt', lineHeight: 1.43, fontWeight: 200, color: GREY }}>
              {note}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Schedule({ label, lines, firstOnPage }: { label: string; lines: string[]; firstOnPage: boolean }) {
  const first = firstOnPage ? PAGE_TOP : 14.39
  const pitch = 4.94
  return (
    <div style={{ position: 'relative', paddingTop: firstOnPage ? 0 : mm(13.7) }}>
      {!firstOnPage && <RowRule />}
      <div style={{ position: 'relative', paddingTop: mm(first - baselineOffset(pitch, 10)) }}>
        <div style={{ position: 'absolute', left: mm(30.01), top: mm(first - baselineOffset(pitch, 10)), ...body10, lineHeight: mm(pitch), color: INK }}>
          {label}
        </div>
        <div style={{ marginLeft: mm(75.28), ...body10, lineHeight: mm(pitch), color: GREY }}>
          {lines.map((l, i) => (
            <div key={i}>- {l}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Timeline and Acceptance: a wide label and the body in the third column. */
function Wide({
  label,
  body,
  firstOnPage,
  gapAbove,
  signatures,
}: {
  label: string
  body: string
  firstOnPage: boolean
  /** Previous block's last line → this block's rule. */
  gapAbove: number
  signatures?: string[]
}) {
  const top = firstOnPage ? PAGE_TOP : 14.15
  const SIG = 7.05
  return (
    <div style={{ position: 'relative', paddingTop: firstOnPage ? 0 : mm(gapAbove - DESC) }}>
      {!firstOnPage && <FullRule />}
      <div style={{ position: 'relative', paddingTop: mm(top - B10) }}>
        <Label text={label} baselineTop={top + 0.8} width={72} />
        <div style={{ marginLeft: mm(75.28), width: mm(BODY_W), ...body10, color: GREY, textAlign: 'justify', whiteSpace: 'pre-line' }}>
          {body}
        </div>
        {signatures && signatures.length > 0 && (
          <div style={{ marginTop: mm(16.54 - DESC - baselineOffset(SIG, 10)) }}>
            {signatures.map((s, i) => (
              <div key={i} style={{ position: 'relative', height: mm(SIG), ...body10, lineHeight: mm(SIG), color: INK }}>
                <span style={{ position: 'absolute', left: mm(30.15) }}>{s}</span>
                <Hairline style={{ position: 'absolute', left: mm(75.5), width: mm(63.78), top: mm(baselineOffset(SIG, 10) - HAIR / 2) }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
