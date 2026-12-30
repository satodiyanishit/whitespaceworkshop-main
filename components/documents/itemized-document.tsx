'use client'

import type { ItemizedContent, TermItem } from '@/lib/billing/content'
import { fill } from '@/lib/billing/content'
import { printDate, printMoney, printQuantity, printSerial } from '@/lib/billing/print-format'
import { PagedDocument, type FlowBlock } from './paged'
import {
  A4Page,
  Band,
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
  Txt,
} from './primitives'

/**
 * The quotation and the invoice — GST and without-GST — as one layout,
 * matching BRANDING-(WITHOUT )GST-QUOTATION.pdf and (WITHOUT )GST-INVOICE.pdf.
 *
 * Page 1 onward: the items table, then the totals. Then a new page for the
 * terms and payment terms. Every page repeats the letterhead, title and
 * client block, as the PDFs do. Rows that don't apply (no discount, no GST)
 * are left out entirely and what follows moves up.
 */

export type ItemizedDocData = {
  number: string
  date: Date | string
  clientName: string
  clientGstin: string | null
  projectName: string | null
  gstEnabled: boolean
  gstRate: number
  discountEnabled: boolean
  /** Rupees. */
  items: { title: string; description: string | null; quantity: number; unit: string | null; rate: number; amount: number }[]
  totals: { subtotal: number; discount: number; gst: number; total: number }
  content: ItemizedContent
}

// Geometry, from the reference PDFs (mm).
const TITLE_RULE = 91.29
const BAND_TOP = 129.43
const FLOW_TOP = 142.14
const LINE = 4.23
const ITEM_BASE = baselineOffset(LINE, 10)
const TERM_LINE = 6.35
const TERM_BASE = baselineOffset(TERM_LINE, 10)

export function ItemizedDocument({ data, layoutKey }: { data: ItemizedDocData; layoutKey: string }) {
  const { content } = data
  const { texts, company } = content
  const L = texts.labels
  const rate = trimRate(data.gstRate)
  const vars = { rate }

  const blocks: FlowBlock[] = []

  data.items.forEach((item, i) => {
    blocks.push({ key: `item${i}`, group: 'items', render: () => <ItemRow item={item} index={i} /> })
  })
  blocks.push({ key: 'totals', group: 'items', render: () => <Totals data={data} rate={rate} /> })

  const terms = texts.terms.filter(enabled)
  const payment = texts.paymentTerms.filter(enabled)
  terms.forEach((term, i) => {
    blocks.push({
      key: `term${term.id}${i}`,
      group: 'terms',
      render: ({ firstOnPage }) => (
        <Bullet term={term} vars={vars} lead={i === 0 || firstOnPage} />
      ),
    })
  })
  payment.forEach((term, i) => {
    blocks.push({
      key: `pay${term.id}${i}`,
      group: 'terms',
      render: ({ firstOnPage }) => (
        <>
          {i === 0 && !(firstOnPage && terms.length === 0) && (
            <SubBand label={L.paymentTermsHeading} gap={data.gstEnabled ? 8.2 : 9.71} />
          )}
          <Bullet term={term} vars={vars} lead={i === 0 || firstOnPage} plainDash />
        </>
      ),
    })
  })

  const thankYou = texts.thankYou.trim()
  const thankOn = (index: number, isLast: boolean) =>
    Boolean(thankYou) && (texts.thankYouOnEveryPage || isLast)

  return (
    <PagedDocument
      blocks={blocks}
      layoutKey={layoutKey}
      flowTop={() => FLOW_TOP}
      flowBottom={(i, isLast) => (thankOn(i, isLast) ? 265.5 : 278)}
      renderPage={({ index, count, group, flow }) => {
        const isLast = index === count - 1
        // Page 1 of a GST document shows the client's GSTIN where the
        // project name goes, as in the PDFs; later pages show the project.
        const showGstin = data.gstEnabled && index === 0 && Boolean(data.clientGstin)
        return (
          <A4Page last={isLast}>
            <Letterhead company={company} />
            <TitleBlock heading={texts.heading} size={61.44} baseline={80.02} ruleY={TITLE_RULE} />
            <InfoBlock
              top={TITLE_RULE}
              rows={[
                [
                  { label: L.clientName, value: data.clientName },
                  showGstin
                    ? { label: L.gstin, value: data.clientGstin ?? '' }
                    : { label: data.projectName ? L.projectName : '', value: data.projectName ?? '' },
                ],
                [
                  { label: L.date, value: printDate(data.date, texts.dateFormat) },
                  { label: L.documentNo, value: data.number },
                ],
              ]}
            />
            <Band top={BAND_TOP}>
              {(y) =>
                group === 'terms' ? (
                  <Txt x={15} y={y} size={11} color={GREY}>
                    {terms.length ? L.termsHeading : L.paymentTermsHeading}
                  </Txt>
                ) : (
                  <>
                    <Txt x={15} y={y} size={11} color={GREY}>{L.srNo}</Txt>
                    <Txt x={33.22} y={y} size={11} color={GREY}>{L.description}</Txt>
                    <Txt x={135.89} y={y} size={11} color={GREY} right>{L.quantity}</Txt>
                    <Txt x={164.81} y={y} size={11} color={GREY} right>{L.rate}</Txt>
                    <Txt x={195} y={y} size={11} color={GREY} right>{L.amount}</Txt>
                  </>
                )
              }
            </Band>
            {flow}
            <Footer
              pageLabel={fill(L.page, { page: index + 1, pages: count })}
              thankYou={thankOn(index, isLast) ? thankYou : undefined}
            />
          </A4Page>
        )
      }}
    />
  )
}

const enabled = (t: TermItem) => t.enabled && (t.title.trim() !== '' || t.body.trim() !== '')

function trimRate(rate: number) {
  return Number.isInteger(rate) ? String(rate) : rate.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

const text10 = { fontSize: '10pt', lineHeight: mm(LINE), fontWeight: 300 } as const

function ItemRow({ item, index }: { item: ItemizedDocData['items'][number]; index: number }) {
  const qty = printQuantity(item.quantity) + (item.unit ? ` ${item.unit}` : '')
  const cell = (right: number) =>
    ({ position: 'absolute', top: mm(5.92), right: mm(right), whiteSpace: 'nowrap', ...text10 }) as const
  return (
    <div style={{ position: 'relative', paddingTop: mm(5.92), paddingBottom: mm(0.87) }}>
      <div style={{ position: 'absolute', top: mm(5.92), left: mm(0.13), ...text10 }}>{printSerial(index)}</div>
      <div style={{ marginLeft: mm(18.49), width: mm(86.5), ...text10, color: INK, overflowWrap: 'anywhere' }}>
        {item.title}
      </div>
      {item.description && (
        <div
          style={{
            marginLeft: mm(18.49),
            width: mm(86.5),
            marginTop: mm(1.14),
            ...text10,
            color: GREY,
            whiteSpace: 'pre-line',
            overflowWrap: 'anywhere',
          }}
        >
          {item.description}
        </div>
      )}
      <div style={cell(59.16)}>{qty}</div>
      <div style={cell(30.19)}>{printMoney(item.rate)}</div>
      <div style={cell(0)}>{printMoney(item.amount)}</div>
    </div>
  )
}

function Totals({ data, rate }: { data: ItemizedDocData; rate: string }) {
  const L = data.content.texts.labels
  const rows: [string, number][] = [[L.subtotal, data.totals.subtotal]]
  if (data.discountEnabled && data.totals.discount > 0) rows.push([L.discount, data.totals.discount])
  if (data.gstEnabled) rows.push([fill(L.gst, { rate }), data.totals.gst])
  // Subtotal alone would only repeat the total, so it shows with another row.
  const showRows = rows.length > 1
  const ROW = 4.94
  const bank = data.content.company.bankDetails.trim()
  const note = !data.gstEnabled ? L.taxNote.trim() : ''

  return (
    <div style={{ position: 'relative', paddingTop: mm(6.29) }}>
      <Hairline />
      {bank && (
        <div style={{ position: 'absolute', left: 0, top: mm(6.29 + 5.8), width: mm(95), fontSize: '9pt', lineHeight: mm(4.23), color: GREY }}>
          <div style={{ color: INK, fontWeight: 350 }}>{L.bankHeading}</div>
          <div style={{ whiteSpace: 'pre-line' }}>{bank}</div>
        </div>
      )}
      <div style={{ marginLeft: mm(104.76), width: mm(75.24) }}>
        {showRows && (
          <>
            {/* First baseline 9.63 mm under the rule; 4.94 mm between rows. */}
            <div style={{ paddingTop: mm(9.63 - baselineOffset(ROW, 10) - 0.25 * PT) }}>
              {rows.map(([label, value]) => (
                <div
                  key={label}
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10pt', lineHeight: mm(ROW), fontWeight: 300, paddingLeft: mm(2.27), paddingRight: mm(2.86) }}
                >
                  <span>{label}</span>
                  <span>{printMoney(value)}</span>
                </div>
              ))}
            </div>
            <Hairline style={{ marginTop: mm(3.69) }} />
          </>
        )}
        <div
          style={{
            marginTop: mm(showRows ? 4.4 : 8.19),
            height: mm(9.06),
            background: BOX,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            paddingLeft: mm(2.38),
            paddingRight: mm(2.86),
            fontSize: '12pt',
            fontWeight: 400,
            lineHeight: mm(9.06),
            printColorAdjust: 'exact',
            WebkitPrintColorAdjust: 'exact',
          }}
        >
          <span style={{ position: 'relative', top: mm(6.05 - baselineOffset(9.06, 12)) }}>{L.total}</span>
          <span style={{ position: 'relative', top: mm(6.05 - baselineOffset(9.06, 12)) }}>{printMoney(data.totals.total)}</span>
        </div>
        {note && (
          <div style={{ marginTop: mm(4.05 - 1.1 * 7 * PT), textAlign: 'right', paddingRight: mm(0.18), fontSize: '7pt', lineHeight: 1.43, fontWeight: 200, color: GREY }}>
            {note}
          </div>
        )}
      </div>
    </div>
  )
}

function Bullet({
  term,
  vars,
  lead,
  plainDash,
}: {
  term: TermItem
  vars: Record<string, string>
  /** First of its list on the page: carries the gap below the band. */
  lead: boolean
  /** Payment terms: a light dash and no bold lead-in. */
  plainDash?: boolean
}) {
  const titled = term.title.trim() !== ''
  return (
    <div
      style={{
        position: 'relative',
        paddingTop: lead ? mm(9.84 - TERM_BASE) : 0,
        paddingLeft: mm(6.35),
        fontSize: '10pt',
        lineHeight: mm(TERM_LINE),
        fontWeight: 300,
        whiteSpace: 'pre-line',
      }}
    >
      <span style={{ position: 'absolute', left: 0, fontWeight: titled && !plainDash ? 450 : 300 }}>-</span>
      {titled && <span style={{ fontWeight: 450 }}>{fill(term.title, vars)} </span>}
      {fill(term.body, vars)}
    </div>
  )
}

/** "Payment Terms" between its two rules, inside the terms flow. */
function SubBand({ label, gap }: { label: string; gap: number }) {
  const w = 0.25 * PT
  // gap: last term's baseline → the rule. The two approved PDFs differ
  // (8.20 mm GST, 9.71 mm without), so each keeps its own.
  return (
    <div style={{ paddingTop: mm(gap - (TERM_LINE - TERM_BASE)) }}>
      <div style={{ position: 'relative', height: mm(12.71) }}>
        <Hairline style={{ position: 'absolute', top: mm(-w / 2) }} />
        <div style={{ position: 'absolute', left: 0, top: mm(7.57 - 1.1 * 11 * PT), fontSize: '11pt', lineHeight: 1.43, fontWeight: 300, color: GREY }}>
          {label}
        </div>
        <Hairline style={{ position: 'absolute', top: mm(12.71 - w / 2) }} />
      </div>
    </div>
  )
}
