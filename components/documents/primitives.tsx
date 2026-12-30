import type { CSSProperties, ReactNode } from 'react'
import type { Company } from '@/lib/billing/content'

/**
 * Building blocks of the printed documents. Every measurement is in mm on a
 * 210 × 297 page and was read off the studio's approved PDFs (Illustrator
 * exports): 15 mm side margins, 0.25 pt rules, Aspekta at the weights the
 * PDFs embed (200 / 300 / 350 / 400 / 450 / 500 / 550).
 *
 * Text is placed by its baseline, as in the source files. Aspekta's
 * vertical metrics are ascent 1.1 em, descent 0.33 em (no line gap), so a
 * line box of height L for a font of size S has its baseline at
 * (L − 1.43·S)/2 + 1.1·S from its top — see baselineOffset.
 *
 * Colours are the PDFs' own values (raw hex, like every /print page).
 */

export const INK = '#000000'
export const GREY = '#5e5e5e'
export const RULE = '#231f20'
export const BOX = '#e3e3e3'

/** mm per point. */
export const PT = 25.4 / 72
const ASCENT = 1.1
const CONTENT = 1.43

/** Where the baseline sits inside a line box `lineHeight` mm tall. */
export function baselineOffset(lineHeight: number, sizePt: number) {
  const s = sizePt * PT
  return (lineHeight - CONTENT * s) / 2 + ASCENT * s
}

export const mm = (v: number) => `${v}mm`

export function A4Page({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <section
      className="doc-page"
      style={{
        position: 'relative',
        width: '210mm',
        height: '297mm',
        overflow: 'hidden',
        background: '#ffffff',
        color: INK,
        breakAfter: last ? 'auto' : 'page',
        pageBreakAfter: last ? 'auto' : 'always',
      }}
    >
      {children}
    </section>
  )
}

/** One line of text with its baseline at y. `right` aligns its end to x. */
export function Txt({
  x,
  y,
  size,
  weight = 300,
  color = INK,
  right,
  maxWidth,
  children,
  style,
}: {
  x: number
  y: number
  size: number
  weight?: number
  color?: string
  right?: boolean
  maxWidth?: number
  children: ReactNode
  style?: CSSProperties
}) {
  const s = size * PT
  return (
    <div
      style={{
        position: 'absolute',
        top: mm(y - ASCENT * s),
        ...(right ? { right: mm(210 - x), textAlign: 'right' } : { left: mm(x) }),
        fontSize: `${size}pt`,
        lineHeight: CONTENT,
        fontWeight: weight,
        color,
        whiteSpace: 'nowrap',
        ...(maxWidth ? { maxWidth: mm(maxWidth), overflow: 'hidden', textOverflow: 'ellipsis' } : {}),
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/** Several lines, first baseline at y, `pitch` mm apart. */
export function Lines({
  x,
  y,
  pitch,
  size,
  weight = 300,
  color = INK,
  lines,
}: {
  x: number
  y: number
  pitch: number
  size: number
  weight?: number
  color?: string
  lines: string[]
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(x),
        top: mm(y - baselineOffset(pitch, size)),
        fontSize: `${size}pt`,
        lineHeight: mm(pitch),
        fontWeight: weight,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      {lines.map((l, i) => (
        <div key={i}>{l || '\u00a0'}</div>
      ))}
    </div>
  )
}

/**
 * A 0.25 pt line as vector art. A div this thin gets rounded up to a whole
 * pixel (0.75 pt) when Chrome prints; an SVG stroke keeps its exact width.
 */
export function Hairline({ style }: { style?: CSSProperties }) {
  const w = 0.25 * PT
  return (
    <svg
      aria-hidden="true"
      preserveAspectRatio="none"
      viewBox="0 0 100 1"
      style={{ display: 'block', width: '100%', height: mm(w), overflow: 'visible', ...style }}
    >
      <line x1="0" y1="0.5" x2="100" y2="0.5" stroke={RULE} strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ strokeWidth: mm(w) }} />
    </svg>
  )
}

/** A 0.25 pt horizontal rule centred on y. */
export function Rule({ y, x1 = 15, x2 = 195 }: { y: number; x1?: number; x2?: number }) {
  const w = 0.25 * PT
  return (
    <Hairline style={{ position: 'absolute', left: mm(x1), width: mm(x2 - x1), top: mm(y - w / 2) }} />
  )
}

/** The studio's mark, bottom left of every page. */
export function LogoMark() {
  // Outline traced from the PDFs (mm, origin at the mark's top-left).
  const points =
    '0,2.130 0,0 0.221,0 0.221,1.809 4.957,0 12.709,1.830 12.709,0 12.930,0 12.930,2.109 4.972,0.231'
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12.93 2.13"
      style={{ position: 'absolute', left: mm(15), top: mm(286.019), width: mm(12.93), height: mm(2.13) }}
    >
      <polygon points={points} fill={INK} />
    </svg>
  )
}

/** Top band: studio name, contact columns, and the rules above and below. */
export function Letterhead({ company }: { company: Company }) {
  const nameLines = company.nameLines.split('\n').slice(0, 3)
  return (
    <>
      <Rule y={15} />
      <Lines x={15} y={32.63} pitch={7.29} size={20} weight={550} lines={nameLines} />
      {company.email && <Txt x={92.62} y={29.53} size={8}>{company.email}</Txt>}
      {company.phone && <Txt x={92.62} y={32.91} size={8}>{company.phone}</Txt>}
      {company.gstin && <Txt x={92.62} y={38.9} size={8}>GSTIN: {company.gstin}</Txt>}
      {company.website && <Txt x={142.23} y={29.49} size={8}>{company.website}</Txt>}
      {company.address && (
        <Txt x={142.23} y={32.88} size={8} maxWidth={53}>
          {company.address}
        </Txt>
      )}
      {company.state && <Txt x={142.37} y={38.9} size={8}>State: {company.state}</Txt>}
      <Rule y={53.14} />
    </>
  )
}

/** Bottom of every page: optional thank-you, rule, mark, page number. */
export function Footer({ pageLabel, thankYou }: { pageLabel: string; thankYou?: string }) {
  return (
    <>
      {thankYou && (
        <>
          <Rule y={269.29} />
          <Txt x={15} y={276.86 + 0.3} size={11} color={GREY}>{thankYou}</Txt>
        </>
      )}
      <Rule y={282} />
      <LogoMark />
      <Txt x={195} y={287.82} size={8} color={GREY} right>
        {pageLabel}
      </Txt>
    </>
  )
}

/** The big document title and the rule under it. */
export function TitleBlock({
  heading,
  size,
  baseline,
  ruleY,
}: {
  heading: string
  size: number
  baseline: number
  ruleY: number
}) {
  return (
    <>
      <Txt x={13.95} y={baseline} size={size} weight={550}>
        {heading}
      </Txt>
      <Rule y={ruleY} />
    </>
  )
}

/** Client Name / Date on the left, two more label–value pairs on the right. */
export function InfoBlock({
  top,
  rows,
}: {
  /** The rule above the block. */
  top: number
  rows: [{ label: string; value: string }, { label: string; value: string }][]
}) {
  // +0.24 / 4.81: Chrome sets these lines a touch high; measured against
  // the PDFs at 300 DPI (true positions 17.96 and 4.65).
  const y1 = top + 17.96 + 0.24
  return (
    <>
      {rows.map(([left, right], i) => {
        const y = y1 + i * 4.81
        return (
          <div key={i}>
            <Txt x={15} y={y} size={11} color={GREY}>{left.label}</Txt>
            <Txt x={45.67} y={y} size={11} weight={350} maxWidth={43.5}>{left.value}</Txt>
            {right.label && <Txt x={90} y={y} size={11} color={GREY}>{right.label}</Txt>}
            {right.label && (
              <Txt x={125.59} y={y} size={11} weight={350} maxWidth={69.4}>{right.value}</Txt>
            )}
          </div>
        )
      })}
    </>
  )
}

/** The labelled band between two rules that opens a page's content. */
export function Band({ top, children }: { top: number; children: (baseline: number) => ReactNode }) {
  return (
    <>
      <Rule y={top} />
      {children(top + 7.57)}
      <Rule y={top + 12.71} />
    </>
  )
}

/** Splits on newlines and drops trailing blanks. */
export function splitLines(text: string) {
  return text.replace(/\s+$/, '').split('\n')
}
