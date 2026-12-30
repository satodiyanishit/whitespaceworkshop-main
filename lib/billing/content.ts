/**
 * Every printed text on a document — studio details, headings, labels,
 * terms, footers — and the built-in defaults, copied from the studio's
 * approved PDFs.
 *
 * Settings → Documents stores overrides per key (DocumentSetting rows); a
 * missing row means the default below. When a quotation or invoice is
 * created, the resolved company + template texts are copied into its
 * `content` column, so changing a default later never rewrites a document
 * already sent. The editor can then change that one document's texts.
 *
 * Pure data and functions only: this file is imported by the browser too.
 */

export type CompanyIdentity = 'gst' | 'plain'

export type Company = {
  /** Printed large, top left. One line per line. */
  nameLines: string
  email: string
  phone: string
  website: string
  address: string
  /** Blank = not printed. */
  gstin: string
  /** e.g. "24-Gujarat". Blank = not printed. */
  state: string
  /** Printed under the totals on invoices when filled in. */
  bankDetails: string
}

/** A bullet or a titled row. Empty title = no bold lead-in. */
export type TermItem = { id: string; title: string; body: string; enabled: boolean }

export type ItemizedLabels = {
  clientName: string
  date: string
  projectName: string
  gstin: string
  documentNo: string
  srNo: string
  description: string
  quantity: string
  rate: string
  amount: string
  subtotal: string
  /** {rate} becomes the document's GST rate. */
  gst: string
  discount: string
  total: string
  /** Under the total when GST is off. Blank = hidden. */
  taxNote: string
  termsHeading: string
  paymentTermsHeading: string
  bankHeading: string
  /** {page} and {pages}. */
  page: string
}

export type ItemizedTexts = {
  heading: string
  labels: ItemizedLabels
  terms: TermItem[]
  paymentTerms: TermItem[]
  /** Above the footer rule. Blank = hidden. */
  thankYou: string
  thankYouOnEveryPage: boolean
  /** Tokens DD, MM, YYYY. */
  dateFormat: string
}

export type StatementTexts = {
  heading: string
  labels: {
    clientName: string
    statementDate: string
    projectName: string
    gstin: string
    quotationNo: string
    invoiceNo: string
    srNo: string
    date: string
    mode: string
    received: string
    balance: string
    empty: string
    page: string
  }
  modes: Record<PaymentModeKey, string>
  dateFormat: string
}

export type ProposalTexts = {
  heading: string
  labels: {
    clientName: string
    date: string
    projectName: string
    gstin: string
    documentNo: string
    page: string
  }
  intro: string
  scopeLabel: string
  scope: TermItem[]
  feesLabel: string
  areaLabel: string
  rateLabel: string
  discountLabel: string
  gstLabel: string
  totalLabel: string
  taxNote: string
  scheduleLabel: string
  schedule: TermItem[]
  termsLabel: string
  terms: TermItem[]
  timelineLabel: string
  timeline: string
  acceptanceLabel: string
  acceptanceText: string
  /** One per line, each printed with a signature line. */
  signatureLabels: string
  dateFormat: string
}

export type PaymentModeKey =
  | 'CASH'
  | 'UPI'
  | 'BANK_TRANSFER'
  | 'SAVING_ACCOUNT'
  | 'CURRENT_ACCOUNT'
  | 'CHEQUE'
  | 'OTHER'

export type TemplateKind = 'quotation' | 'invoice' | 'proposal' | 'statement'
export type TemplateKey = `${TemplateKind}.${CompanyIdentity}`

export type TemplateTexts = {
  quotation: ItemizedTexts
  invoice: ItemizedTexts
  proposal: ProposalTexts
  statement: StatementTexts
}

/** What a quotation or invoice keeps in its `content` column. */
export type ItemizedContent = { company: Company; texts: ItemizedTexts }
export type ProposalContent = { company: Company; texts: ProposalTexts }

export const TEMPLATE_KEYS: TemplateKey[] = [
  'quotation.gst',
  'quotation.plain',
  'proposal.gst',
  'proposal.plain',
  'invoice.gst',
  'invoice.plain',
  'statement.gst',
  'statement.plain',
]

export const TEMPLATE_TITLES: Record<TemplateKey, string> = {
  'quotation.gst': 'Quotation — GST',
  'quotation.plain': 'Quotation — without GST',
  'proposal.gst': 'Proposal — GST',
  'proposal.plain': 'Proposal — without GST',
  'invoice.gst': 'Invoice — GST',
  'invoice.plain': 'Invoice — without GST',
  'statement.gst': 'Payment statement — GST',
  'statement.plain': 'Payment statement — without GST',
}

export const identityOf = (gstEnabled: boolean): CompanyIdentity => (gstEnabled ? 'gst' : 'plain')
export const templateKey = (kind: TemplateKind, gstEnabled: boolean): TemplateKey =>
  `${kind}.${identityOf(gstEnabled)}`

/* --------------------------------------------------------------- defaults -- */

let seq = 0
const t = (title: string, body: string): TermItem => ({ id: `d${++seq}`, title, body, enabled: true })

const CONTACT = {
  email: 'info@whitespaceworkshop.com',
  phone: '+91 72010 15015',
  website: 'whitespaceworkshop.com',
  address: '1206, The Accord, Nana Mava Road, Rajkot.',
  bankDetails: '',
}

export const DEFAULT_COMPANY: Record<CompanyIdentity, Company> = {
  gst: {
    nameLines: 'WHITE SPACE\nWORKSHOP',
    ...CONTACT,
    gstin: '24EERPK9047G1Z1',
    state: '24-Gujarat',
  },
  plain: {
    nameLines: 'THE WS\nWORKSHOP',
    ...CONTACT,
    gstin: '',
    state: '',
  },
}

const ITEMIZED_LABELS: ItemizedLabels = {
  clientName: 'Client Name:',
  date: 'Date:',
  projectName: 'Project Name:',
  gstin: 'GSTIN:',
  documentNo: 'Quotation No.:',
  srNo: 'Sr. No.',
  description: 'Description',
  quantity: 'Quantity',
  rate: 'Rate',
  amount: 'Amount',
  subtotal: 'Subtotal:',
  gst: 'GST @ {rate}%:',
  discount: 'Discount :',
  total: 'TOTAL:',
  taxNote: 'GST extra, if applicable.',
  termsHeading: 'Terms & Conditions',
  paymentTermsHeading: 'Payment Terms',
  bankHeading: 'Bank Details',
  page: 'Page {page} of {pages}',
}

const QUOTATION_PAYMENT_TERMS = () => [
  t('', '50% Advance: Upon confirmation of the quotation.'),
  t('', '40% Payment: Upon design completion and approval.'),
  t('', '10% Final Payment: Before final delivery of files or project handover.'),
  t('', 'All payments must be made as per the agreed payment schedule.'),
]

const INVOICE_TERMS = (taxes: string) => [
  t('Payment Due:', 'Payment must be made within the due date mentioned on this invoice.'),
  t('Scope of Work:', 'Services will be provided as per the agreed scope mentioned in the invoice.'),
  t('Additional Charges:', 'Any extra requirements, modifications or additional work will be charged separately.'),
  t('Project Timeline:', 'Delivery timelines may vary depending on project requirements and client approvals.'),
  t('Cancellation:', 'Any advance payment made is non-refundable once the project work has commenced.'),
  t('Final Deliverables:', 'Final files and deliverables will be shared after receipt of the full payment.'),
  t('Taxes:', taxes),
]

const PROPOSAL_SCOPE = () => [
  t('Architectural Planning\n& Space Planning', 'Planning and arrangement of spaces to ensure functionality, comfort and efficient utilization of the available site area.'),
  t('Conceptual\nArchitectural Design', "Development of architectural concepts, building forms and design elements based on the client's vision and project requirements."),
  t('Floor Plan\nDevelopment', 'Preparation of floor plans, including room layouts, circulation, dimensions and functional zoning as per project requirements.'),
  t('Elevation Design', 'Designing building elevations with suitable proportions, materials, textures and architectural elements to enhance the overall appearance.'),
  t('3D Architectural\nVisualization', '3D modelling and visualization to help clients understand the proposed architectural design. High-quality rendering charges will be billed separately.'),
  t('Detailed Architectural\nDrawings & Sections', 'Preparation of detailed floor plans, elevations, sections, staircase details and necessary construction details.'),
  t('Site Planning &\nDevelopment', 'Planning of building positioning, entrance access, parking arrangements, landscape zones and external circulation.'),
  t('Material & Finish\nSelection', 'Guidance in selecting suitable materials, facade finishes, colours and textures in accordance with the approved design concept.'),
  t('Site Visits & Design\nCoordination', 'Periodic site visits and coordination to ensure architectural design accuracy and implementation during project execution.'),
]

const PROPOSAL_TERMS = () => [
  t('Project Scope', 'The services included in this quotation are limited to the scope of work mentioned in the proposal. Any additional services or requirements will be charged separately.'),
  t('Design Fees', 'Professional fees will be calculated based on the agreed project area (per sq. ft.). Any changes in the total project area may result in a revision of the quoted amount.'),
  t('3D Rendering Charges', '3D visualization is included as per the agreed design scope. Photorealistic rendering, additional views and extra render revisions will be charged separately.'),
  t('Payment Terms', 'Payments must be made according to the agreed payment schedule. Work will proceed to the next stage upon receipt of the respective payment.'),
  t('Design Revisions', 'Reasonable design revisions are included during the design development stage. Major changes or modifications after design approval will be considered additional work and charged separately.'),
  t('Material &\nProduct Selection', "Material, facade finishes, colours and architectural elements will be selected based on the approved design and client's budget. Final material and product costs will be borne by the client."),
  t('Site Visits & Execution', 'Site visits and execution supervision will be provided as per the agreed scope. Any additional site visits or extended supervision requirements may attract extra charges.'),
  t('Execution &\nThird-Party Costs', 'Construction materials, labour charges, contractor payments, structural consultancy, transportation and other execution-related expenses are not included in professional design fees unless specifically mentioned.'),
  t('Client Responsibilities', 'The client must provide accurate project details, timely approvals, site access and necessary information to ensure smooth project progress.'),
  t('Quotation Validity', 'This quotation is valid for 15 days from the date of issue. Any changes after the validity period may result in revised pricing.'),
  t('Taxes &\nAdditional Charges', 'Applicable GST and other statutory charges will be charged extra, wherever applicable. Any service or requirement outside the agreed scope will be billed separately.'),
]

function proposalTexts(gst: boolean): ProposalTexts {
  return {
    heading: 'PROPOSAL',
    labels: {
      clientName: 'Client Name:',
      date: 'Date:',
      projectName: 'Project Name:',
      gstin: 'GSTIN:',
      documentNo: 'Quotation No.:',
      page: 'Page {page} of {pages}',
    },
    intro:
      "The proposed design aims to create a space that reflects the client's vision while maintaining a balance between functionality, aesthetics, and thoughtful detailing. Our approach focuses on understanding the requirements of the space, developing a cohesive design language, and translating ideas into practical design solutions. This proposal outlines the design approach and scope of work for the project.",
    scopeLabel: 'Scope\nof Work:',
    scope: PROPOSAL_SCOPE(),
    feesLabel: 'Fees and\nPayment Terms',
    areaLabel: 'Total Project Area:',
    rateLabel: 'Rate Per Sq. Ft.:',
    discountLabel: 'Discount :',
    gstLabel: 'GST @ {rate}%:',
    totalLabel: 'Total\nProfessional Fees:',
    taxNote: gst ? '' : 'GST extra, if applicable.',
    scheduleLabel: 'Payment Schedule:',
    schedule: [
      t('', '40% – Booking Advance'),
      t('', '30% – Design Approval'),
      t('', '20% – Working Drawings'),
      t('', '10% – Final Handover'),
    ],
    termsLabel: 'Terms &\nConditions',
    terms: PROPOSAL_TERMS(),
    timelineLabel: 'Project Timeline',
    timeline:
      'The estimated project duration is 8-12 Months, starting from the date of project confirmation. The timeline may vary depending on project requirements, client approvals, payment schedules and site readiness.',
    acceptanceLabel: 'Acceptance & Approval',
    acceptanceText: 'By approving this quotation, the client agrees to the above terms and conditions.',
    signatureLabels: 'Client Name:\nSignature:\nDate:',
    dateFormat: 'DD-MM-YYYY',
  }
}

function statementTexts(): StatementTexts {
  return {
    heading: 'PAYMENT STATEMENT',
    labels: {
      clientName: 'Client Name:',
      statementDate: 'Statement Date:',
      projectName: 'Project Name:',
      gstin: 'GSTIN:',
      quotationNo: 'Quotation No.:',
      invoiceNo: 'Invoice No.:',
      srNo: 'Sr. No.',
      date: 'Date',
      mode: 'Payment Mode',
      received: 'Amount Received',
      balance: 'Balance Due',
      empty: 'No payments received yet.',
      page: 'Page {page} of {pages}',
    },
    modes: {
      CASH: 'Cash',
      UPI: 'UPI',
      BANK_TRANSFER: 'Bank Transfer',
      SAVING_ACCOUNT: 'Saving a/c',
      CURRENT_ACCOUNT: 'Current a/c',
      CHEQUE: 'Cheque',
      OTHER: 'Other',
    },
    dateFormat: 'DD / MM / YYYY',
  }
}

/** The built-in texts for every template, fresh each call (ids are reused). */
export function defaultTemplate<K extends TemplateKind>(kind: K, identity: CompanyIdentity): TemplateTexts[K] {
  const gst = identity === 'gst'
  const byKind: { [P in TemplateKind]: () => TemplateTexts[P] } = {
    quotation: () => ({
      heading: 'QUOTATION',
      labels: { ...ITEMIZED_LABELS, taxNote: gst ? '' : ITEMIZED_LABELS.taxNote },
      terms: gst
        ? [
            t('GST & Taxes:', 'GST @ {rate}% will be charged additionally on the total taxable amount, as applicable under GST regulations.'),
            t('Quotation Validity:', 'This quotation is valid for 15 days from the date of issue.'),
            t('Scope of Work:', 'All services and deliverables will be provided as mentioned in this quotation. Additional work will be charged separately.'),
            t('Revisions:', 'Any changes beyond the agreed scope will be charged additionally.'),
            t('Project Timeline:', 'The timeline will be mutually agreed upon and may vary depending on client feedback and approvals.'),
            t('Additional Charges:', 'Extra requirements, modifications, production and third-party expenses will be billed separately.'),
            t('Cancellation & Delivery:', 'Advance payment is non-refundable once work commences. Final deliverables will be shared after full payment.'),
          ]
        : [
            t('Quotation Validity:', 'This quotation is valid for 15 days from the date of issue.'),
            t('Scope of Work:', 'All services and deliverables will be provided as mentioned in this quotation. Additional work will be charged separately.'),
            t('Revisions:', 'Any changes beyond the agreed scope will be charged additionally.'),
            t('Project Timeline:', 'The timeline will be mutually agreed upon and may vary depending on client feedback and approvals.'),
            t('Additional Charges:', 'Extra requirements, modifications, production and third-party expenses will be billed separately.'),
            t('Cancellation:', 'Advance payment is non-refundable once the project work has commenced.'),
            t('Final Deliverables:', 'Final files will be shared after receipt of the full payment.'),
          ],
      paymentTerms: QUOTATION_PAYMENT_TERMS(),
      thankYou: '',
      thankYouOnEveryPage: false,
      dateFormat: 'DD / MM / YYYY',
    }),
    invoice: () => ({
      heading: 'INVOICE',
      labels: {
        ...ITEMIZED_LABELS,
        documentNo: 'Invoice No.:',
        taxNote: gst ? '' : ITEMIZED_LABELS.taxNote,
      },
      terms: INVOICE_TERMS(
        gst
          ? 'GST @ {rate}% has been charged on the taxable amount, as applicable under GST regulations.'
          : 'GST is not charged on this invoice.'
      ),
      paymentTerms: [],
      thankYou: gst ? 'Thank you for choosing White Space Workshop.' : 'Thank you for choosing The WS Workshop.',
      // As in the approved PDFs: the GST invoice thanks on its last page only.
      thankYouOnEveryPage: !gst,
      dateFormat: 'DD / MM / YYYY',
    }),
    proposal: () => proposalTexts(gst),
    statement: () => statementTexts(),
  }
  return byKind[kind]() as TemplateTexts[K]
}

/* ---------------------------------------------------------------- merging -- */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * Stored texts over the defaults, key by key, so a field added to the
 * defaults later still appears on documents saved before it existed. Arrays
 * (term lists) are taken whole from the stored side; wrong-typed stored
 * values fall back to the default.
 */
export function mergeOver<T>(base: T, stored: unknown): T {
  if (stored === undefined || stored === null) return base
  if (Array.isArray(base)) {
    if (!Array.isArray(stored)) return base
    return stored
      .filter(isPlainObject)
      .map((item, i) => normalizeTerm(item, i)) as unknown as T
  }
  if (isPlainObject(base)) {
    if (!isPlainObject(stored)) return base
    const out: Record<string, unknown> = { ...base }
    for (const key of Object.keys(base)) {
      out[key] = mergeOver((base as Record<string, unknown>)[key], stored[key])
    }
    return out as T
  }
  return typeof stored === typeof base ? (stored as T) : base
}

function normalizeTerm(item: Record<string, unknown>, i: number): TermItem {
  return {
    id: typeof item.id === 'string' && item.id ? item.id : `t${i}`,
    title: typeof item.title === 'string' ? item.title : '',
    body: typeof item.body === 'string' ? item.body : '',
    enabled: item.enabled !== false,
  }
}

/** A quotation's or invoice's saved content, filled in from the defaults. */
export function resolveItemizedContent(
  stored: unknown,
  fallback: ItemizedContent
): ItemizedContent {
  const content: ItemizedContent = {
    company: mergeOver(fallback.company, isPlainObject(stored) ? stored.company : undefined),
    texts: mergeOver(fallback.texts, isPlainObject(stored) ? stored.texts : undefined),
  }
  // Quotations saved before this system kept their own terms as free text:
  // they print after the template's terms until the quotation is next saved.
  if (isPlainObject(stored) && typeof stored.legacyTerms === 'string' && !stored.texts) {
    const extra = stored.legacyTerms
      .split('\n')
      .map((l) => l.trim().replace(/^\d+\s*[.)]\s*/, ''))
      .filter(Boolean)
      .map((body, i) => ({ id: `legacy${i}`, title: '', body, enabled: true }))
    content.texts = { ...content.texts, terms: [...content.texts.terms, ...extra] }
  }
  return content
}

export function resolveProposalContent(stored: unknown, fallback: ProposalContent): ProposalContent {
  return {
    company: mergeOver(fallback.company, isPlainObject(stored) ? stored.company : undefined),
    texts: mergeOver(fallback.texts, isPlainObject(stored) ? stored.texts : undefined),
  }
}

/** For writing a content object into a Json column. */
export function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json
}

/** "{rate}" → "18", "{page}" → "2" … */
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m))
}

export const newTermId = () => `t${Math.random().toString(36).slice(2, 10)}`
