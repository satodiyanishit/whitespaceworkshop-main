'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2,
  CheckSquare,
  FileText,
  FolderKanban,
  Layers,
  ListTodo,
  ReceiptText,
  RotateCcw,
  Wallet,
  Trash2,
} from 'lucide-react'
import {
  restoreItem,
  purgeItem,
  emptyRecycleBin,
  type DeletedItem,
  type DeletedKind,
} from '@/lib/actions/recycle-bin'
import { formatDateTime } from '@/lib/format'

const KIND_LABEL: Record<DeletedKind, string> = {
  task: 'Task',
  todo: 'Todo',
  client: 'Client',
  quotation: 'Quotation',
  invoice: 'Invoice',
  payment: 'Payment',
  project: 'Project',
  service: 'Service',
}
const KIND_ICON = {
  task: CheckSquare,
  todo: ListTodo,
  client: Building2,
  quotation: FileText,
  invoice: ReceiptText,
  payment: Wallet,
  project: FolderKanban,
  service: Layers,
}

export function RecycleBinList({ items }: { items: DeletedItem[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  function run(action: () => Promise<{ success: boolean; error?: string }>, done?: string) {
    setError(null)
    setNote(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.success) return setError(result.error ?? 'That could not be done.')
        if (done) setNote(done)
        router.refresh()
      } catch {
        setError('That could not be done. Refresh the page and try again.')
      }
    })
  }

  function purge(item: DeletedItem) {
    if (
      !window.confirm(
        `Delete "${item.title}" permanently? This cannot be undone — it will be gone for good.`
      )
    )
      return
    run(() => purgeItem(item.kind, item.id), `"${item.title}" was deleted permanently.`)
  }

  function empty() {
    if (
      !window.confirm(
        `Permanently delete all ${items.length} item${items.length === 1 ? '' : 's'} in the recycle bin? This cannot be undone.`
      )
    )
      return
    run(emptyRecycleBin, 'The recycle bin is empty.')
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-i-8a8a87">
          {items.length === 0
            ? 'Nothing deleted'
            : `${items.length} deleted item${items.length === 1 ? '' : 's'}, newest first`}
        </p>
        {items.length > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={empty}
            className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-c2413a/40 hover:text-i-c2413a disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            Empty recycle bin
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      {note && (
        <p role="status" className="rounded-lg bg-s-e3f4dc px-3.5 py-2.5 text-sm text-i-3e7a2e">
          {note}
        </p>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-l-ececea bg-s-ffffff py-16 text-center">
          <Trash2 className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium text-i-1f1f1e">The recycle bin is empty</p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              Deleted tasks, todos, clients, quotations, invoices, payments, projects and services land here,
              whoever deleted them.
            </p>
          </div>
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-l-f1f1ef text-left text-xs text-i-8a8a87">
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Belonged to</th>
                <th className="px-4 py-3 font-medium">Deleted</th>
                <th className="w-52 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f1f1ef">
              {items.map((item) => {
                const Icon = KIND_ICON[item.kind]
                return (
                  <tr key={`${item.kind}-${item.id}`} className="transition hover:bg-s-f7f7f6">
                    <td className="px-4 py-3">
                      <p className="flex items-center gap-2 font-medium text-i-1f1f1e">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-i-c9c9c6" />
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-i-8a8a87">
                        {KIND_LABEL[item.kind]} · {item.context}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-i-6e6e6b">{item.ownerNames}</td>
                    <td className="px-4 py-3">
                      <p className="tabular-nums text-i-6e6e6b">{formatDateTime(item.deletedAt)}</p>
                      <p className="text-xs text-i-8a8a87">by {item.deletedByName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => restoreItem(item.kind, item.id),
                              `"${item.title}" is back.`
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-s-3e7a2e px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-s-2f5f22 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => purge(item)}
                          className="flex items-center gap-1 rounded-lg border border-l-ececea px-2.5 py-1.5 text-xs font-medium text-i-6e6e6b transition hover:border-l-c2413a/40 hover:text-i-c2413a disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
