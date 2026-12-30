'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Mail, Phone, MapPin, Pencil, FilePlus2, FolderKanban } from 'lucide-react'
import type { ProjectStatus, ProjectType } from '@prisma/client'
import { inr, formatDate } from '@/lib/format'
import { ClientForm } from './client-form'
import { AnimatePresence } from 'motion/react'

type Detail = {
  id: string
  name: string
  companyName: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  /** GSTIN, state and the rest — only sent to a Super Admin. */
  billing: {
    contactPerson: string | null
    gstin: string | null
    state: string | null
    stateCode: string | null
    placeOfSupply: string | null
  } | null
  createdAt: Date | string
  /** Super Admin only (false for Admins and Team) — getClientDetail also strips project values. */
  canSeeMoney: boolean
  projects: {
    id: string
    title: string
    type: ProjectType
    status: ProjectStatus
    deadline: Date | string | null
    projectValue: number | null
  }[]
}

export function ClientDetailView({ client }: { client: Detail }) {
  const [editing, setEditing] = useState(false)
  const { canSeeMoney } = client

  return (
    <div className="space-y-4">
      {/* Profile */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-s-2a2a29 text-base font-medium text-white">
              {client.name.charAt(0).toUpperCase()}
            </span>
            <div>
              <h1 className="text-xl font-medium tracking-tight text-i-1f1f1e">{client.name}</h1>
              {client.companyName && (
                <p className="text-sm text-i-8a8a87">{client.companyName}</p>
              )}
              <p className="mt-0.5 text-xs text-i-8a8a87">
                Client since {formatDate(client.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            {/* The document system is Super Admin only — so is canSeeMoney. */}
            {canSeeMoney && (
            <Link
              href={`/dashboard/quotations/new?clientId=${client.id}`}
              className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New quotation
            </Link>
            )}
          </div>
        </div>

        {(client.email || client.phone || client.address) && (
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-l-f1f1ef pt-4 text-sm">
            {client.email && (
              <a href={`mailto:${client.email}`} className="flex items-center gap-2 text-i-6e6e6b transition hover:text-i-3e7a2e">
                <Mail className="h-3.5 w-3.5 text-i-c9c9c6" />
                {client.email}
              </a>
            )}
            {client.phone && (
              <a href={`tel:${client.phone}`} className="flex items-center gap-2 text-i-6e6e6b transition hover:text-i-3e7a2e">
                <Phone className="h-3.5 w-3.5 text-i-c9c9c6" />
                {client.phone}
              </a>
            )}
            {client.address && (
              <span className="flex items-center gap-2 text-i-6e6e6b">
                <MapPin className="h-3.5 w-3.5 text-i-c9c9c6" />
                {client.address}
              </span>
            )}
          </div>
        )}

        {client.billing &&
          (client.billing.gstin || client.billing.state || client.billing.contactPerson || client.billing.placeOfSupply) && (
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-l-f1f1ef pt-4 text-sm sm:grid-cols-4">
              {[
                ['Contact person', client.billing.contactPerson],
                ['GSTIN', client.billing.gstin],
                [
                  'State',
                  client.billing.state
                    ? `${client.billing.state}${client.billing.stateCode ? ` (${client.billing.stateCode})` : ''}`
                    : null,
                ],
                ['Place of supply', client.billing.placeOfSupply],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-i-8a8a87">{k}</dt>
                  <dd className="tabular-nums text-i-3a3a39">{v || '—'}</dd>
                </div>
              ))}
            </dl>
          )}

        {client.notes && (
          <p className="mt-4 whitespace-pre-wrap border-t border-l-f1f1ef pt-4 text-sm text-i-6e6e6b">
            {client.notes}
          </p>
        )}
      </div>

      {/* Projects */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff">
        <div className="border-b border-l-f1f1ef px-5 py-3.5">
          <h2 className="text-sm font-medium text-i-1f1f1e">
            Projects <span className="text-i-8a8a87">({client.projects.length})</span>
          </h2>
        </div>

        {client.projects.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <FolderKanban className="h-5 w-5 text-i-c9c9c6" />
            <p className="text-xs text-i-8a8a87">
              No projects yet — accepting a quotation creates one.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-l-f1f1ef">
            {client.projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/dashboard/projects/${p.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition hover:bg-s-f7f7f6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-i-1f1f1e">{p.title}</p>
                    <p className="text-xs text-i-8a8a87">
                      {p.type.toLowerCase()} · {p.status.toLowerCase()}
                      {p.deadline && ` · due ${formatDate(p.deadline)}`}
                    </p>
                  </div>
                  {canSeeMoney && p.projectValue !== null && (
                    <span className="shrink-0 text-sm tabular-nums text-i-6e6e6b">
                      {inr(p.projectValue)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AnimatePresence>
        {editing && (
          <ClientForm
            initial={{
              id: client.id,
              name: client.name,
              companyName: client.companyName,
              email: client.email,
              phone: client.phone,
              address: client.address,
              notes: client.notes,
              ...(client.billing ?? {}),
            }}
            showBilling={!!client.billing}
            onClose={() => setEditing(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
