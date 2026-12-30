# White Space Workshop — ERP system

## Project context

Internal ERP for White Space Workshop, an interior design + graphic design + social media agency studio. Manages leads, quotations, clients, projects, tasks, design file approvals, services, and personal to-do lists. Three fixed roles: Super Admin, Admin, Employee. No client-facing login for now (schema is designed so one can be added later without a rebuild).

## Tech stack

- **Framework**: Next.js 14+ (App Router), TypeScript, React — one app for frontend and backend, no separate API service
- **Backend**: Next.js Route Handlers + Server Actions
- **ORM**: Prisma
- **Database**: MySQL, hosted on Aiven (free tier to start)
- **Auth**: NextAuth.js (Auth.js) v5, Credentials provider, JWT session strategy, role embedded in the token
- **UI**: Tailwind CSS + shadcn/ui
- **Colours**: every UI colour is a token from `app/globals.css` — `bg-s-…` (surfaces), `border-l-…`/`ring-l-…` (lines), `text-i-…` (ink). Names are ids taken from the original palette (`bg-s-f7f7f6`), not the current value — change a colour by editing its value in `:root`. Current look: warm sand backdrop, frosted sidebar, near-white content panel, white cards, near-black strong fills, lime for done, gold accents. Use a token, never a raw `bg-[#…]`. There is no dark mode (removed by request). `/print/*` pages and the document renderers in `components/documents/` keep raw hex — they draw the printed PDFs.
- **Motion**: `motion` (Framer Motion), imported from `motion/react`. Presets live in `components/ui/motion.ts` (`MODAL_OVERLAY`, `MODAL_PANEL`, `POPOVER`, `PAGE`, `SPRING`) — spread them so everything moves alike. Modals are `motion.div` backdrop + panel, and whoever renders one wraps the `{open && <Form/>}` in `<AnimatePresence>` so it animates out. `app/dashboard/template.tsx` fades each page in. Board cards and to-do rows use a shared `layoutId` so they glide between columns/groups — keep native HTML drag on the inner `<article>`, never on the `motion.*` element (motion owns `onDrag*`). `MotionConfig reducedMotion="user"` in `components/providers.tsx` turns it all down for reduce-motion users.
- **File storage**: Cloudinary (design file uploads, versions, thumbnails)
- **Email**: Resend (payment/deadline reminders)
- **Hosting**: Vercel
- **Validation**: Zod, shared between client and server

## Auth & role rules

- Three roles on the `User` model: `SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`.
- Anyone can sign up at `/signup`. Sign-up always creates an `EMPLOYEE` with `status: 'pending'` — never trust a role from that form. A pending account can't sign in until a Super Admin approves it on `/dashboard/team`; login says so only once the password has checked out, so the page can't be used to discover which emails exist.
- `User.status` is one of `pending` (awaiting approval), `active`, `inactive` (deactivated). Only `active` may sign in.
- Role and status changes live on `/dashboard/team` (Super Admin only). Two locks in `updateUser`: nobody changes their own role or status, and the last active Super Admin can't be demoted or deactivated.
- `prisma/seed.ts` creates exactly one account: the Super Admin. Everyone else signs up or is added from Team & Roles.
- Passwords: everyone changes their own at `/dashboard/settings` (current password required; `changeOwnPassword` takes the user id from the session, never the form). Someone locked out is given a temporary password by a Super Admin from Team & Roles (`resetUserPassword`). There is no email-based reset.
- `/dashboard/settings` is each user's own account, so **all three roles** reach it — it is not Super Admin only.
- A Super Admin renames anyone from Team & Roles (pencil beside the name). The JWT keeps the name from sign-in, so `auth()` in `lib/auth.ts` reads the current name from the database on every call — a rename shows everywhere at once. `proxy.ts` uses the edge-safe `authConfig` and never needs names.
- **Avatar colours** are per person, never shared: `components/ui/avatar.tsx` gives the n-th account (oldest first, from the dashboard layout) the n-th of 12 colours, so up to 12 people all differ and a new account never changes anyone else's. Always draw a person with `Avatar`/`AvatarStack` or `useAvatarColor(id)` — never pick a colour by hand.
- `Project.projectValue` is **Super Admin only** — stripped server-side in `listProjects`, `getProjectDetail`, `getClientDetail` and the dashboard, and the field is hidden in the project form, so it never reaches an Admin's or Team member's browser.
- **Deleting is a soft delete.** `Task`, `Todo`, `Client`, `Quotation`, `Invoice`, `Payment`, `Project` and `Service` carry `deletedAt` + `deletedById`; `deleteTask`, `deleteTodo`, `deleteClient`, `deleteQuotation`, `deleteInvoice`, `deletePayment`, `deleteProject` and `deleteService` set them instead of removing the row, and **every** query filters `deletedAt: null` (lists, counts, `lib/scope.ts`, the dashboard, the overdue-todo check). `/dashboard/recycle-bin` (Super Admin only) restores an item or deletes it for good — `purgeItem`/`emptyRecycleBin` in `lib/actions/recycle-bin.ts` are the only real deletes, and they only ever touch rows already in the bin. `deleteClient` (Admin+) refuses while the client still has projects, quotations or invoices (binned ones count) — removing the client would orphan them. `deleteService` (Admin+) refuses while any task, quotation line or invoice line still points at the service, because those records print its name — retiring (`isActive: false`) is the move there, and it drops the service from every picker without touching history. Purging a quotation or invoice also removes its versions, its binned payments and its billing case once nothing else uses it; restoring an invoice or payment is refused if it would double-bill. Any new deletable model should follow the same pattern and be added to the bin.
- A task can be assigned to **several people**: `TaskAssignee` (join table), not a column on `Task`. `setTaskAssignees` replaces the whole list in one call, and anyone can assign. Team members' Tasks board shows tasks assigned to them (`assignees.some(userId)`).
- **Every new task needs at least one assignee** — `createTaskSchema` requires `assigneeIds` (min 1), so both the Tasks board form and the quick-add on a project's page ask for one. An existing task can still be cleared back to unassigned through `setTaskAssignees`.
- The Tasks board filters live in the URL (`?type=&assignee=&mine=&sort=`), so a filtered board can be bookmarked. They sit in one row: quick filters (Overdue / High priority / Due in 3 days, client-side), Only mine, a project-type dropdown, Assignee, then Sort and search kept together on the right. Sort is `newest` (default, left out of the URL), `oldest` or `priority` (High → Low, ties newest first); it orders the cards inside every column, client-side. The allowed values are `TASK_SORTS` in `lib/validations/task.ts` — anything else falls back to newest. `assignee` is a user id or `unassigned`; an id that isn't on the team is ignored rather than queried. Picking a person clears "Only mine" and vice versa — they're the same filter. Employees don't get the assignee filter: their board is their own tasks, so it could only come back empty. `listTasks` collects its conditions into `AND` rather than one object, because the project and assignee conditions each come from two places and a repeated key would drop the earlier one.
- The to-do list's **priority and sort control are open to all three roles** — each user only ever sees their own todos, so there is nothing one user could learn about another.
- **The document system is Super Admin only** (by request, 2026-12-28): quotations and proposals, invoices, payments, the Ledger, payment statements, Settings → Documents and every `/print/*` page. `proxy.ts` blocks the routes for Admin and Team, the sidebar's Billing group is Super Admin only, and every action in `lib/actions/quotations.ts`, `invoices.ts`, `billing.ts` and `document-settings.ts` calls `requireRole(['SUPER_ADMIN'])`. A client's GSTIN/state/place of supply and a service's default rate are billing data too: only a Super Admin's form shows them, and the actions drop them from anyone else's input.
- **Billing model.** Each quotation opens a `BillingCase`; converting it to an invoice puts the invoice on the same case, so payments (filed against the case) show on both. An invoice made directly opens its own case. Billed = the live (non-cancelled) invoice's total, else the quotation's; balance = billed − payments, and a payment above the balance is refused. Payments are kept apart from the Finance module's bank transactions.
- **Money**: lines → subtotal → discount (₹ or %, off the subtotal) → taxable → one GST line on the taxable amount → total. Worked in paise by `lib/billing/money.ts`, shared by the editor's preview and the server, which always recomputes. One GST rate per document (no CGST/SGST split — the studio bills inside Gujarat).
- **Statuses.** Quotation: Draft / Sent / Approved / Rejected / Expired; Draft or Sent past `validUntil` *shows* as Expired. Invoice stores Draft / Issued / Cancelled; Unpaid / Partially paid / Paid / Overdue are derived from payments (`lib/billing/status.ts`), never stored. An issued invoice is locked: `reopenInvoice` (reason required) puts it back to draft; `cancelInvoice` needs a reason. A quotation with a live invoice can't be edited or deleted; converting refuses while one exists.
- **Document texts.** Every printed text and the studio details live in `lib/billing/content.ts` (built-in defaults from the studio's PDFs), overridden per template in `DocumentSetting` (Settings → Documents). A document copies the resolved texts into its own `content` when created, so changing a default never alters an existing document. GST documents print as *White Space Workshop* with GSTIN, non-GST as *The WS Workshop*. Numbering is `DocumentSequence` (prefix + padded number, taken under a row lock). Every save writes a `DocumentVersion` snapshot.
- **Print pages** render with `components/documents/*`, measured and paginated in the browser to match the reference PDFs to within about half a millimetre (fonts: Aspekta, plus a ₹-only Noto subset in `app/fonts/NotoSansRupee.woff2`). PDFs are the browser's "Save as PDF"; `PrintDocumentButton` waits for `data-doc-ready` before opening the print dialog.
- `/dashboard/activity` is Super Admin only: it lists task phase moves (who, from → to, date and time) from `ActivityLog`. `updateTaskStatus` writes one row per real move — a drag that lands back on the same phase records nothing. The dashboard's "Recent activity" widget follows the same rule.
- `proxy.ts` protects every `/dashboard/*` and `/print/*` route. Unauthenticated users redirect to `/login`.
- Role gates access:
  - **Employee** (shown in the UI as **Team**; the stored role stays `EMPLOYEE`): cannot reach Team & Roles, Activity Log, Finance or any of the document system (quotations, invoices, ledger, print pages). There is no Reports page.
  - Clients and Projects are **shared with everyone** — a client or project added by one person is visible to all roles. Only the Tasks board stays personal (tasks assigned to you), and a project's value is Super Admin only.
  - Employees **can** assign any task they can see to anyone on the team (`assignTask`, `listAssignableUsers`), and set an assignee when creating one. Deleting a task, and editing a task that isn't theirs, stay Admin+ — that's the `canDelete` prop, separate from `canAssign`. Projects/Tasks views are scoped to their own assignments only.
  - **Admin**: cannot reach Team & Roles, Activity Log, Finance or the document system (quotations, invoices, ledger, print pages, Settings → Documents), and never sees a project's value. Everything else is full access.
  - **Super Admin**: full access to everything.
- Sidebar and page-level checks both enforce this — don't rely on hiding a nav link alone; guard the route handlers/server actions too.

## Folder structure

```
white-space-workshop/
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx          # sidebar + topbar shell
│   │   ├── dashboard/page.tsx
│   │   ├── leads/
│   │   ├── quotations/
│   │   ├── clients/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── services/
│   │   ├── todos/
│   │   └── team/
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       └── webhooks/
├── lib/
│   ├── actions/                # quotations.ts, invoices.ts, billing.ts (payments, statements, ledger), document-settings.ts, projects.ts, tasks.ts, services.ts, todos.ts, …
│   ├── billing/                # money.ts, content.ts (document texts), status.ts, draft.ts (editor model), server.ts
│   ├── auth.ts                 # NextAuth config, role helpers
│   ├── db.ts                   # Prisma client singleton
│   └── validations/            # Zod schemas
├── components/
│   ├── ui/                     # shadcn components
│   └── modules/                # feature-specific components
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── middleware.ts
└── package.json
```

## Database schema

This mirrors `prisma/schema.prisma`, which is the source of truth — change the schema there (via a migration) and keep this copy in sync.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

enum Role {
  SUPER_ADMIN
  ADMIN
  EMPLOYEE
}

enum LeadStatus {
  NEW
  CONTACTED
  QUOTATION
  WON
  LOST
}

/// A quotation is either waiting on the client (REMINDER), agreed, or not.
/// Where a quotation stands with the client. EXPIRED is set by hand (the
/// app flags a SENT quotation once validUntil has passed).
enum QuotationStatus {
  DRAFT
  SENT
  APPROVED
  REJECTED
  EXPIRED
}

/// ITEMIZED is the line-item quotation. PROPOSAL is the interior/architect
/// proposal, priced as project area × rate per unit instead of lines.
enum QuotationKind {
  ITEMIZED
  PROPOSAL
}

/// Only the document's own state. Unpaid / partly paid / paid / overdue are
/// worked out from the payments, never stored, so they can't drift.
enum InvoiceStatus {
  DRAFT
  ISSUED
  CANCELLED
}

enum DiscountType {
  PERCENT
  AMOUNT
}

enum PaymentMode {
  CASH
  UPI
  BANK_TRANSFER
  SAVING_ACCOUNT
  CURRENT_ACCOUNT
  CHEQUE
  OTHER
}

enum DocumentType {
  QUOTATION
  INVOICE
}

enum ProjectType {
  ARCHITECTURE
  INTERIOR
  BRANDING
}

enum ProjectStatus {
  BRIEF
  CONCEPT
  DRAFT
  REVISION
  FINAL
  DELIVERED
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  REVIEW
  DONE
}

enum Priority {
  LOW
  MEDIUM
  HIGH
}

enum ApprovalStatus {
  PENDING
  APPROVED
  CHANGES_REQUESTED
}

/// Finance: the studio's three real money accounts.
enum FinanceAccountType {
  CASH
  SAVING
  CURRENT
}

/// What a ledger row means. TRANSFER moves money between our own accounts,
/// OWNER_* is the owner's capital — neither is business income or expense.
enum FinanceTxType {
  MONEY_IN
  MONEY_OUT
  TRANSFER
  OWNER_INVESTMENT
  OWNER_WITHDRAWAL
}

/// Financial rows are never deleted — a mistake is VOID and stays readable.
enum FinanceTxStatus {
  ACTIVE
  VOID
}

enum FinanceCategoryKind {
  INCOME
  EXPENSE
}

enum ReminderStatus {
  UPCOMING
  DUE_TODAY
  OVERDUE
  DONE
}

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(EMPLOYEE)
  status       String   @default("active")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  leadsAssigned      Lead[]                  @relation("LeadAssignee")
  clientsCreated     Client[]
  quotationsCreated  Quotation[]
  projectsCreated    Project[]
  projectAssignments ProjectAssignee[]
  taskAssignments    TaskAssignee[]
  filesUploaded      ProjectFile[]
  reminders          Reminder[]
  activityLogs       ActivityLog[]
  notifications      Notification[]
  servicesCreated    Service[]
  todos              Todo[]
  financeCreated     FinanceTransaction[]    @relation("FinanceTxCreatedBy")
  financeVoided      FinanceTransaction[]    @relation("FinanceTxVoidedBy")
  reconciliations    FinanceReconciliation[]
  clientsDeleted     Client[]                @relation("ClientDeletedBy")
  quotationsDeleted  Quotation[]             @relation("QuotationDeletedBy")
  invoicesCreated    Invoice[]               @relation("InvoiceCreatedBy")
  invoicesDeleted    Invoice[]               @relation("InvoiceDeletedBy")
  paymentsCreated    Payment[]               @relation("PaymentCreatedBy")
  paymentsDeleted    Payment[]               @relation("PaymentDeletedBy")
  documentVersions   DocumentVersion[]
  projectsDeleted    Project[]               @relation("ProjectDeletedBy")
  tasksDeleted       Task[]                  @relation("TaskDeletedBy")
  todosDeleted       Todo[]                  @relation("TodoDeletedBy")
  servicesDeleted    Service[]               @relation("ServiceDeletedBy")
}

model Client {
  id          String  @id @default(cuid())
  name        String
  companyName String?
  email       String?
  phone       String?
  /// Billing address — printed on quotations and invoices.
  address     String?
  notes       String? @db.Text

  /// Billing details for quotations and invoices (Super Admin only).
  contactPerson String?
  gstin         String?
  state         String?
  stateCode     String?
  placeOfSupply String?

  createdBy   User     @relation(fields: [createdById], references: [id])
  createdById String
  createdAt   DateTime @default(now())

  /// Soft delete — see Task.deletedAt. A client can only be deleted once it
  /// has no projects, quotations or invoices left.
  deletedAt   DateTime?
  deletedBy   User?     @relation("ClientDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  leads               Lead[]
  quotations          Quotation[]
  invoices            Invoice[]
  billingCases        BillingCase[]
  projects            Project[]
  financeTransactions FinanceTransaction[]

  @@index([deletedAt])
}

model Lead {
  id           String     @id @default(cuid())
  name         String
  phone        String?
  email        String?
  service      String
  budget       Decimal?   @db.Decimal(12, 2)
  followUpDate DateTime?
  status       LeadStatus @default(NEW)
  client       Client?    @relation(fields: [clientId], references: [id])
  clientId     String?
  assignedTo   User?      @relation("LeadAssignee", fields: [assignedToId], references: [id])
  assignedToId String?
  createdAt    DateTime   @default(now())
}

/// One piece of billed work: a quotation, the invoice(s) raised from it and
/// every payment against either. Payments hang off the case, not a document,
/// so an advance taken on a quotation is the same row the invoice later
/// shows — converting never copies or duplicates a payment.
model BillingCase {
  id        String   @id @default(cuid())
  client    Client?  @relation(fields: [clientId], references: [id])
  clientId  String?
  createdAt DateTime @default(now())

  quotation Quotation?
  invoices  Invoice[]
  payments  Payment[]

  @@index([clientId])
}

/// A quotation or an interior proposal (kind). The client's details are
/// copied in when it is saved, so editing the client later never rewrites
/// a document already sent. Every money column is worked out on the server
/// from the lines — never taken from the browser.
model Quotation {
  id              String        @id @default(cuid())
  quotationNumber String        @unique
  kind            QuotationKind @default(ITEMIZED)
  billingCase     BillingCase   @relation(fields: [billingCaseId], references: [id])
  billingCaseId   String        @unique

  client          Client? @relation(fields: [clientId], references: [id])
  clientId        String?
  /// Snapshot of the client, as printed.
  clientName      String
  clientAddress   String? @db.Text
  clientPhone     String?
  clientEmail     String?
  clientGstin     String?
  clientState     String?
  clientStateCode String?
  placeOfSupply   String?

  projectName        String?
  /// Who referred the enquiry. NULL means a direct client.
  reference          String?
  projectDescription String? @db.Text

  status        QuotationStatus @default(DRAFT)
  /// The date printed on the quotation.
  quotationDate DateTime        @default(now())
  validUntil    DateTime?

  gstEnabled      Boolean      @default(false)
  gstRate         Decimal      @default(18) @db.Decimal(5, 2)
  discountEnabled Boolean      @default(false)
  discountType    DiscountType @default(AMOUNT)
  /// A percentage or a ₹ amount, per discountType.
  discountValue   Decimal      @default(0) @db.Decimal(12, 2)

  /// Proposals only: priced as area × rate.
  projectArea Decimal? @db.Decimal(12, 2)
  areaRate    Decimal? @db.Decimal(12, 2)
  areaUnit    String?

  /// Worked out on save: subtotal − discount = taxable; + GST = total.
  subtotal       Decimal @default(0) @db.Decimal(12, 2)
  discountAmount Decimal @default(0) @db.Decimal(12, 2)
  taxableAmount  Decimal @default(0) @db.Decimal(12, 2)
  gstAmount      Decimal @default(0) @db.Decimal(12, 2)
  totalAmount    Decimal @default(0) @db.Decimal(12, 2)

  /// Every printed text — studio details, headings, labels, terms — copied
  /// from Settings → Documents when created, then edited per document. See
  /// lib/billing/content.ts.
  content Json?

  createdBy   User     @relation(fields: [createdById], references: [id])
  createdById String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  /// Soft delete — see Task.deletedAt.
  deletedAt   DateTime?
  deletedBy   User?     @relation("QuotationDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  items    QuotationItem[]
  projects Project[]
  invoices Invoice[]

  @@index([deletedAt])
  @@index([clientId])
}

model QuotationItem {
  id          String    @id @default(cuid())
  quotation   Quotation @relation(fields: [quotationId], references: [id], onDelete: Cascade)
  quotationId String
  sortOrder   Int       @default(0)
  /// The line's heading on the PDF.
  title       String
  /// Printed in grey under the title; may run several lines.
  description String?   @db.Text
  quantity    Decimal   @default(1) @db.Decimal(12, 2)
  unit        String?
  rate        Decimal   @db.Decimal(12, 2)
  amount      Decimal   @db.Decimal(12, 2)
  service     Service?  @relation(fields: [serviceId], references: [id], onDelete: SetNull)
  serviceId   String?

  @@index([quotationId, sortOrder])
}

/// Raised directly or converted from a quotation (quotationId). Shares its
/// quotation's billing case, so both show one payment history.
model Invoice {
  id            String      @id @default(cuid())
  invoiceNumber String      @unique
  billingCase   BillingCase @relation(fields: [billingCaseId], references: [id])
  billingCaseId String
  /// Set when converted. A quotation has at most one invoice that isn't
  /// cancelled — enforced in convertQuotationToInvoice.
  quotation     Quotation?  @relation(fields: [quotationId], references: [id])
  quotationId   String?

  client          Client? @relation(fields: [clientId], references: [id])
  clientId        String?
  clientName      String
  clientAddress   String? @db.Text
  clientPhone     String?
  clientEmail     String?
  clientGstin     String?
  clientState     String?
  clientStateCode String?
  placeOfSupply   String?

  projectName String?
  reference   String?

  status       InvoiceStatus @default(DRAFT)
  invoiceDate  DateTime      @default(now())
  dueDate      DateTime?
  issuedAt     DateTime?
  cancelledAt  DateTime?
  cancelReason String?       @db.Text

  gstEnabled      Boolean      @default(false)
  gstRate         Decimal      @default(18) @db.Decimal(5, 2)
  discountEnabled Boolean      @default(false)
  discountType    DiscountType @default(AMOUNT)
  discountValue   Decimal      @default(0) @db.Decimal(12, 2)

  subtotal       Decimal @default(0) @db.Decimal(12, 2)
  discountAmount Decimal @default(0) @db.Decimal(12, 2)
  taxableAmount  Decimal @default(0) @db.Decimal(12, 2)
  gstAmount      Decimal @default(0) @db.Decimal(12, 2)
  totalAmount    Decimal @default(0) @db.Decimal(12, 2)

  content Json?

  createdBy   User     @relation("InvoiceCreatedBy", fields: [createdById], references: [id])
  createdById String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  deletedAt   DateTime?
  deletedBy   User?     @relation("InvoiceDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  items InvoiceItem[]

  @@index([deletedAt])
  @@index([billingCaseId])
  @@index([quotationId])
  @@index([clientId])
}

model InvoiceItem {
  id          String   @id @default(cuid())
  invoice     Invoice  @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  invoiceId   String
  sortOrder   Int      @default(0)
  title       String
  description String?  @db.Text
  quantity    Decimal  @default(1) @db.Decimal(12, 2)
  unit        String?
  rate        Decimal  @db.Decimal(12, 2)
  amount      Decimal  @db.Decimal(12, 2)
  service     Service? @relation(fields: [serviceId], references: [id], onDelete: SetNull)
  serviceId   String?

  @@index([invoiceId, sortOrder])
}

/// Money received against a billing case. Edits and deletes are written to
/// ActivityLog with the before/after values; a delete is soft (recycle bin).
model Payment {
  id            String      @id @default(cuid())
  billingCase   BillingCase @relation(fields: [billingCaseId], references: [id])
  billingCaseId String
  date          DateTime
  mode          PaymentMode
  amount        Decimal     @db.Decimal(12, 2)
  reference     String?
  notes         String?     @db.Text

  createdBy   User     @relation("PaymentCreatedBy", fields: [createdById], references: [id])
  createdById String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  deletedAt   DateTime?
  deletedBy   User?     @relation("PaymentDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  @@index([billingCaseId, deletedAt])
  @@index([date])
}

/// A copy of a quotation or invoice as it was after each save, for history.
model DocumentVersion {
  id           String       @id @default(cuid())
  documentType DocumentType
  documentId   String
  version      Int
  snapshot     Json
  /// Why it changed, when it was a controlled edit (reopening an issued invoice).
  reason       String?      @db.Text
  createdBy    User         @relation(fields: [createdById], references: [id])
  createdById  String
  createdAt    DateTime     @default(now())

  @@unique([documentType, documentId, version])
}

/// Settings → Documents. One row per key (studio details, a template's
/// texts); a missing row means the built-in default in lib/billing/defaults.ts.
model DocumentSetting {
  key         String   @id
  value       Json
  updatedById String?
  updatedAt   DateTime @updatedAt
}

/// Running document numbers. Taken inside the transaction that creates the
/// document, so two saves can never get the same number.
model DocumentSequence {
  key        String   @id
  prefix     String
  nextNumber Int      @default(1)
  padding    Int      @default(4)
  updatedAt  DateTime @updatedAt
}

/// Work the studio offers repeatedly. Named once, then reused on tasks and
/// quotation line items. Retired services (isActive = false) stay linked to
/// existing records but drop out of the pickers.
model Service {
  id          String   @id @default(cuid())
  name        String
  description String?  @db.Text
  /// Prefilled on a document line when the service is picked; the line can
  /// change it without touching the service.
  defaultRate Decimal? @db.Decimal(12, 2)
  unit        String?
  category    String?
  isActive    Boolean  @default(true)
  createdBy   User     @relation(fields: [createdById], references: [id])
  createdById String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  /// Soft delete — see Task.deletedAt. A service can only be deleted once no
  /// task or quotation line points at it; otherwise it is retired instead.
  deletedAt   DateTime?
  deletedBy   User?     @relation("ServiceDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  tasks          Task[]
  quotationItems QuotationItem[]
  invoiceItems   InvoiceItem[]

  @@index([deletedAt])
}

model Project {
  id           String        @id @default(cuid())
  client       Client        @relation(fields: [clientId], references: [id])
  clientId     String
  quotation    Quotation?    @relation(fields: [quotationId], references: [id])
  quotationId  String?
  title        String
  type         ProjectType
  status       ProjectStatus @default(BRIEF)
  projectValue Decimal?      @db.Decimal(12, 2)
  createdBy    User          @relation(fields: [createdById], references: [id])
  createdById  String
  startDate    DateTime?
  deadline     DateTime?
  createdAt    DateTime      @default(now())

  /// Soft delete — see Task.deletedAt.
  deletedAt   DateTime?
  deletedBy   User?     @relation("ProjectDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  financeTransactions FinanceTransaction[]
  assignees           ProjectAssignee[]
  tasks               Task[]
  files               ProjectFile[]
  approvals           ClientApproval[]
  revisions           Revision[]

  @@index([deletedAt])
}

model ProjectAssignee {
  id         String   @id @default(cuid())
  project    Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectId  String
  user       User     @relation(fields: [userId], references: [id])
  userId     String
  assignedAt DateTime @default(now())

  @@unique([projectId, userId])
}

model Task {
  id              String     @id @default(cuid())
  project         Project    @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectId       String
  title           String
  description     String?    @db.Text
  priority        Priority   @default(MEDIUM)
  status          TaskStatus @default(TODO)
  progressPercent Int        @default(0)
  dueDate         DateTime?
  createdAt       DateTime   @default(now())

  /// Soft delete: set when someone deletes the task, so it moves to the
  /// recycle bin instead of vanishing. Every query filters on it.
  deletedAt   DateTime?
  deletedBy   User?     @relation("TaskDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  /// A task can be shared — see TaskAssignee.
  assignees TaskAssignee[]
  service   Service?       @relation(fields: [serviceId], references: [id], onDelete: SetNull)
  serviceId String?

  @@index([deletedAt])
}

/// Who is working on a task. A task can be assigned to several people, so
/// this is a join table rather than a column on Task.
model TaskAssignee {
  id         String   @id @default(cuid())
  task       Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  taskId     String
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId     String
  assignedAt DateTime @default(now())

  @@unique([taskId, userId])
  @@index([userId])
}

model ProjectFile {
  id             String         @id @default(cuid())
  project        Project        @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectId      String
  uploadedBy     User           @relation(fields: [uploadedById], references: [id])
  uploadedById   String
  fileUrl        String
  fileType       String?
  version        Int            @default(1)
  approvalStatus ApprovalStatus @default(PENDING)
  createdAt      DateTime       @default(now())

  approvals ClientApproval[]
}

model ClientApproval {
  id         String         @id @default(cuid())
  project    Project        @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectId  String
  file       ProjectFile?   @relation(fields: [fileId], references: [id])
  fileId     String?
  itemType   String
  status     ApprovalStatus @default(PENDING)
  reviewedAt DateTime?
  notes      String?        @db.Text
}

model Revision {
  id             String   @id @default(cuid())
  project        Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectId      String
  itemType       String
  revisionNumber Int      @default(1)
  revisionLimit  Int      @default(3)
  createdAt      DateTime @default(now())
}

model Reminder {
  id                String         @id @default(cuid())
  type              String
  relatedEntityType String?
  relatedEntityId   String?
  dueDate           DateTime
  status            ReminderStatus @default(UPCOMING)
  assignedTo        User           @relation(fields: [assignedToId], references: [id])
  assignedToId      String
  createdAt         DateTime       @default(now())
}

/// One of the three money accounts. The balance is never stored — it is the
/// opening balance plus every ACTIVE ledger row, worked out at query time.
model FinanceAccount {
  id             String             @id @default(cuid())
  type           FinanceAccountType @unique
  name           String
  openingBalance Decimal            @default(0) @db.Decimal(14, 2)
  openingDate    DateTime           @default(now())
  createdAt      DateTime           @default(now())
  updatedAt      DateTime           @updatedAt

  transactions    FinanceTransaction[]    @relation("TxAccount")
  transfersIn     FinanceTransaction[]    @relation("TxToAccount")
  reconciliations FinanceReconciliation[]
}

/// Income and expense headings. Seeded with the studio's list; a Super Admin
/// can add their own.
model FinanceCategory {
  id        String              @id @default(cuid())
  kind      FinanceCategoryKind
  name      String
  isActive  Boolean             @default(true)
  createdAt DateTime            @default(now())

  transactions FinanceTransaction[]

  @@unique([kind, name])
}

/// The ledger. Every rupee in or out of any account is one row here.
///
/// MONEY_IN / OWNER_INVESTMENT credit `account`.
/// MONEY_OUT / OWNER_WITHDRAWAL debit `account`.
/// TRANSFER debits `account` and credits `toAccount` — the total across all
/// accounts is unchanged, and it never reaches Profit & Loss.
model FinanceTransaction {
  id     String          @id @default(cuid())
  type   FinanceTxType
  status FinanceTxStatus @default(ACTIVE)
  date   DateTime
  amount Decimal         @db.Decimal(14, 2)

  account     FinanceAccount  @relation("TxAccount", fields: [accountId], references: [id])
  accountId   String
  /// Transfers only: where the money lands.
  toAccount   FinanceAccount? @relation("TxToAccount", fields: [toAccountId], references: [id])
  toAccountId String?

  category   FinanceCategory? @relation(fields: [categoryId], references: [id])
  categoryId String?
  client     Client?          @relation(fields: [clientId], references: [id])
  clientId   String?
  project    Project?         @relation(fields: [projectId], references: [id])
  projectId  String?

  /// Who paid us, or who we paid.
  counterparty  String?
  paymentMethod String?
  reference     String?
  description   String
  notes         String? @db.Text
  /// Payment proof or bill, on Cloudinary.
  attachmentUrl String?

  reconciledAt DateTime?

  createdBy   User      @relation("FinanceTxCreatedBy", fields: [createdById], references: [id])
  createdById String
  voidedBy    User?     @relation("FinanceTxVoidedBy", fields: [voidedById], references: [id])
  voidedById  String?
  voidedAt    DateTime?
  voidReason  String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([date])
  @@index([accountId, status, date])
  @@index([clientId])
  @@index([projectId])
}

/// "What the bank says" against "what the ledger says", on a given date.
model FinanceReconciliation {
  id            String         @id @default(cuid())
  account       FinanceAccount @relation(fields: [accountId], references: [id])
  accountId     String
  statementDate DateTime
  actualBalance Decimal        @db.Decimal(14, 2)
  erpBalance    Decimal        @db.Decimal(14, 2)
  notes         String?        @db.Text
  createdBy     User           @relation(fields: [createdById], references: [id])
  createdById   String
  createdAt     DateTime       @default(now())

  @@index([accountId, statementDate])
}

model ActivityLog {
  id         String   @id @default(cuid())
  user       User     @relation(fields: [userId], references: [id])
  userId     String
  action     String
  entityType String
  entityId   String
  metadata   Json?
  createdAt  DateTime @default(now())
}

model Notification {
  id                String   @id @default(cuid())
  user              User     @relation(fields: [userId], references: [id])
  userId            String
  message           String
  isRead            Boolean  @default(false)
  relatedEntityType String?
  relatedEntityId   String?
  createdAt         DateTime @default(now())
}

/// A personal to-do. Unlike Task it belongs to no project — each user keeps
/// their own list and only ever sees their own items.
model Todo {
  id                String    @id @default(cuid())
  name              String
  description       String?   @db.Text
  deadline          DateTime
  /// True when a time of day was given, so the list knows to show it.
  hasTime           Boolean   @default(false)
  priority          Priority  @default(MEDIUM)
  isDone            Boolean   @default(false)
  completedAt       DateTime?
  /// Set once the Super Admins have been told this todo went past its
  /// deadline unfinished — guarantees one reminder per todo, never repeats.
  overdueNotifiedAt DateTime?
  user              User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId            String
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  /// Soft delete — see Task.deletedAt.
  deletedAt   DateTime?
  deletedBy   User?     @relation("TodoDeletedBy", fields: [deletedById], references: [id])
  deletedById String?

  @@index([userId, isDone, deadline])
  @@index([deletedAt])
}
```

Notes on the schema:
- Money fields use `Decimal` with `@db.Decimal(12, 2)` for exact precision — never `Float` for currency.
- `Project.quotationId` is nullable — a project doesn't have to originate from a quotation.
- `Quotation.reference` records who referred the enquiry. It is nullable by design: a value means the work came in through a referral, `NULL` means a direct client. It lives only on `Quotation` — a Project inherits its origin through `Project.quotationId`.
- Budget/purchase/profit tracking (`BudgetCategory`, `Purchase`) is intentionally **not** in this schema yet — deferred by request. Don't add it unless asked.
- The old payment ledger (`LedgerEntry`) was removed by request on 2026-09-18. Its replacement (2026-12-28) is the billing ledger: `Payment` rows on a `BillingCase`, shown on `/dashboard/ledger` and each document's payment statement. The Finance module (`FinanceAccount`/`FinanceTransaction`, `/dashboard/finance`) is separate: the studio's own bank accounts, not linked to client payments.
- `Quotation`/`Invoice` keep a snapshot of the client's details (name, address, GSTIN, state, place of supply) as printed; `clientId` links to the client record. Money columns are all stored, recomputed on every save.

## Phase 1 — what to build first

1. `npx create-next-app@latest` with TypeScript, Tailwind, App Router, in the current repo (check the existing `package.json` first — clean up any leftover Vite artifacts like `.vite/` if this repo was previously scaffolded with something else).
2. Install and configure Prisma; use the schema above as `prisma/schema.prisma`.
3. Set up an Aiven MySQL free-tier instance (or ask the user for an existing `DATABASE_URL` if they've already created one) and run the first migration.
4. Install and configure shadcn/ui with Tailwind.
5. Set up NextAuth.js with a Credentials provider, role stored in the JWT, and `middleware.ts` enforcing the role rules above.
6. Build the `/login` page and a minimal authenticated `/dashboard` page as a smoke test — confirm login works and role shows correctly before moving to any feature module.
7. Seed the database (`prisma/seed.ts`) with one user per role for testing.

Do not build any feature module (leads, projects, etc.) until steps 1–7 are working end to end.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
