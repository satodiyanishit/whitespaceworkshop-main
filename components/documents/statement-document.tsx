'use client'

import type { Company, PaymentModeKey, StatementTexts } from '@/lib/billing/content'
import { fill } from '@/lib/billing/content'
import { printDate, printMoney, printSerial } from '@/lib/billing/print-format'
import { PagedDocument, type FlowBlock } from './paged'
import { A4Page, Band, baselineOffset, Footer, GREY, InfoBlock, Letterhead, mm, TitleBlock, Txt } from './primitives'

/**
 * The payment statement — GST-PAYMENT STATEMENT.pdf and WITHOUT GST-PAYMENT
 * STATEMENT.pdf. One row per payment, with the balance still due after it.
 * The same statement prints from the quotation and from its invoice: it is
 * the billing case's, not either document's.
 */

export type StatementData = {
  company: Company
  texts: StatementTexts
  gstEnabled: boolean
  clientName: string
  clientGstin: string | null
  projectName: string | null
  /** The quotation's number, else the invoice's. */
  documentLabel: 'quotation' | 'invoice'
  documentNumber: string
  statementDate: Date | string
  rows: { date: Date | string; mode: PaymentModeKey; amount: number; balance: number }[]
}

const TITLE_RULE = 81.51
const BAND_TOP = 119.66
const FLOW_TOP = 132.37
const ROW = 8.02

export function StatementDocument({ data, layoutKey }: { data: StatementData; layoutKey: string }) {
  const L = data.texts.labels
  const blocks: FlowBlock[] =
    data.rows.length === 0
      ? [{ key: 'empty', render: () => <Row lead cells={[L.empty, '', '', '', '']} grey /> }]
      : data.rows.map((r, i) => ({
          key: `r${i}`,
          render: ({ firstOnPage }) => (
            <Row
              lead={i === 0 || firstOnPage}
              cells={[
                printSerial(i),
                printDate(r.date, data.texts.dateFormat),
                data.texts.modes[r.mode] ?? r.mode,
                printMoney(r.amount),
                printMoney(r.balance),
              ]}
            />
          ),
        }))

  return (
    <PagedDocument
      blocks={blocks}
      layoutKey={layoutKey}
      flowTop={() => FLOW_TOP}
      flowBottom={() => 278}
      renderPage={({ index, count, flow }) => (
        <A4Page last={index === count - 1}>
          <Letterhead company={data.company} />
          <TitleBlock heading={data.texts.heading} size={45.7} baseline={73.13} ruleY={TITLE_RULE} />
          <InfoBlock
            top={TITLE_RULE}
            rows={[
              [
                { label: L.clientName, value: data.clientName },
                data.gstEnabled && data.clientGstin
                  ? { label: L.gstin, value: data.clientGstin }
                  : { label: data.projectName ? L.projectName : '', value: data.projectName ?? '' },
              ],
              [
                { label: L.statementDate, value: printDate(data.statementDate, data.texts.dateFormat) },
                {
                  label: data.documentLabel === 'quotation' ? L.quotationNo : L.invoiceNo,
                  value: data.documentNumber,
                },
              ],
            ]}
          />
          <Band top={BAND_TOP}>
            {(y) => (
              <>
                <Txt x={15} y={y} size={11} color={GREY}>{L.srNo}</Txt>
                <Txt x={33.22} y={y} size={11} color={GREY}>{L.date}</Txt>
                <Txt x={107.43} y={y} size={11} color={GREY} right>{L.mode}</Txt>
                <Txt x={151.22} y={y} size={11} color={GREY} right>{L.received}</Txt>
                <Txt x={195} y={y} size={11} color={GREY} right>{L.balance}</Txt>
              </>
            )}
          </Band>
          {flow}
          <Footer pageLabel={fill(L.page, { page: index + 1, pages: count })} />
        </A4Page>
      )}
    />
  )
}

function Row({ cells, lead, grey }: { cells: string[]; lead?: boolean; grey?: boolean }) {
  const base = { position: 'absolute', top: 0, whiteSpace: 'nowrap' } as const
  return (
    <div
      style={{
        position: 'relative',
        marginTop: lead ? mm(9.39 - baselineOffset(ROW, 10)) : 0,
        height: mm(ROW),
        fontSize: '10pt',
        lineHeight: mm(ROW),
        fontWeight: 300,
        color: grey ? GREY : undefined,
      }}
    >
      <div style={{ ...base, left: mm(0.13) }}>{cells[0]}</div>
      <div style={{ ...base, left: mm(18.49) }}>{cells[1]}</div>
      <div style={{ ...base, right: mm(87.57) }}>{cells[2]}</div>
      <div style={{ ...base, right: mm(43.78) }}>{cells[3]}</div>
      <div style={{ ...base, right: 0 }}>{cells[4]}</div>
    </div>
  )
}
