'use server'

import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { logActivity } from '@/lib/actions/activity'
import {
  DEFAULT_COMPANY,
  TEMPLATE_KEYS,
  defaultTemplate,
  mergeOver,
  toJson,
  type Company,
  type CompanyIdentity,
  type TemplateKey,
  type TemplateKind,
} from '@/lib/billing/content'
import {
  SEQUENCE_DEFAULTS,
  companySettingKey,
  formatSequenceNumber,
  loadCompany,
  loadTexts,
  templateSettingKey,
  type SequenceKey,
} from '@/lib/billing/server'
import { sequenceSchema } from '@/lib/validations/billing'

/**
 * Settings → Documents. The global defaults every new document starts from.
 * A document copies these into its own `content` when it's created, so
 * changing a default here never alters a quotation or invoice already made.
 *
 * Super Admin only, like the whole document system.
 */

const IDENTITIES: CompanyIdentity[] = ['gst', 'plain']

export async function getDocumentSettings() {
  await requireRole(['SUPER_ADMIN'])

  const [companies, templates, sequences, saved] = await Promise.all([
    Promise.all(IDENTITIES.map(async (id) => [id, await loadCompany(id)] as const)),
    Promise.all(
      TEMPLATE_KEYS.map(async (key) => {
        const [kind, identity] = key.split('.') as [TemplateKind, CompanyIdentity]
        return [key, await loadTexts(kind, identity)] as const
      })
    ),
    db.documentSequence.findMany(),
    db.documentSetting.findMany({ select: { key: true, updatedAt: true } }),
  ])

  const seq = (key: SequenceKey) => {
    const row = sequences.find((s) => s.key === key)
    const { prefix, nextNumber, padding } = row ?? SEQUENCE_DEFAULTS[key]
    return { key, prefix, nextNumber, padding, preview: formatSequenceNumber(prefix, nextNumber, padding) }
  }

  return {
    companies: Object.fromEntries(companies) as Record<CompanyIdentity, Company>,
    templates: Object.fromEntries(templates) as Record<TemplateKey, unknown>,
    sequences: { quotation: seq('quotation'), invoice: seq('invoice') },
    /** Which settings differ from the built-ins, and since when. */
    customised: Object.fromEntries(saved.map((s) => [s.key, s.updatedAt.toISOString()])) as Record<string, string>,
  }
}

export type DocumentSettings = Awaited<ReturnType<typeof getDocumentSettings>>

function done() {
  revalidatePath('/dashboard/settings/documents')
}

export async function saveCompanySettings(identity: CompanyIdentity, value: unknown) {
  const session = await requireRole(['SUPER_ADMIN'])
  if (!IDENTITIES.includes(identity)) return { success: false as const, error: 'Unknown studio identity.' }

  // Normalised against the built-ins, so only known fields of the right type are kept.
  const company = mergeOver(DEFAULT_COMPANY[identity], value)
  if (!company.nameLines.trim()) return { success: false as const, error: 'The studio name can’t be empty.' }
  if (identity === 'gst' && !company.gstin.trim()) {
    return { success: false as const, error: 'GST documents need the studio’s GSTIN.' }
  }

  const key = companySettingKey(identity)
  const json = toJson(company) as Prisma.InputJsonValue
  await db.documentSetting.upsert({
    where: { key },
    create: { key, value: json, updatedById: session.user.id },
    update: { value: json, updatedById: session.user.id },
  })
  await logActivity(session.user.id, 'DOCUMENT_SETTINGS_UPDATED', 'DocumentSetting', key)
  done()
  return { success: true as const }
}

export async function saveTemplateTexts(key: TemplateKey, value: unknown) {
  const session = await requireRole(['SUPER_ADMIN'])
  if (!TEMPLATE_KEYS.includes(key)) return { success: false as const, error: 'Unknown template.' }

  const [kind, identity] = key.split('.') as [TemplateKind, CompanyIdentity]
  const texts = mergeOver(defaultTemplate(kind, identity), value)
  const json = toJson(texts) as Prisma.InputJsonValue
  if (JSON.stringify(json).length > 200_000) {
    return { success: false as const, error: 'That template is too long to save.' }
  }

  const settingKey = templateSettingKey(key)
  await db.documentSetting.upsert({
    where: { key: settingKey },
    create: { key: settingKey, value: json, updatedById: session.user.id },
    update: { value: json, updatedById: session.user.id },
  })
  await logActivity(session.user.id, 'DOCUMENT_SETTINGS_UPDATED', 'DocumentSetting', settingKey)
  done()
  return { success: true as const }
}

/** Back to the built-in texts. Existing documents keep what they have. */
export async function resetDocumentSetting(settingKey: string) {
  const session = await requireRole(['SUPER_ADMIN'])
  const allowed = [
    ...IDENTITIES.map(companySettingKey),
    ...TEMPLATE_KEYS.map(templateSettingKey),
  ]
  if (!allowed.includes(settingKey)) return { success: false as const, error: 'Unknown setting.' }

  await db.documentSetting.deleteMany({ where: { key: settingKey } })
  await logActivity(session.user.id, 'DOCUMENT_SETTINGS_RESET', 'DocumentSetting', settingKey)
  done()
  return { success: true as const }
}

export async function saveSequence(input: unknown) {
  const session = await requireRole(['SUPER_ADMIN'])
  const parsed = sequenceSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? 'Check the numbering.' }

  const { key, prefix, nextNumber, padding } = parsed.data
  await db.documentSequence.upsert({
    where: { key },
    create: { key, prefix, nextNumber, padding },
    update: { prefix, nextNumber, padding },
  })
  await logActivity(session.user.id, 'DOCUMENT_SEQUENCE_UPDATED', 'DocumentSequence', key, {
    prefix,
    nextNumber,
    padding,
  })
  done()
  return { success: true as const }
}
