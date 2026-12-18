'use client'

import { useState, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'

/**
 * Keeps balances off the screen until asked for — useful when the laptop is
 * open in front of a client.
 *
 * The state is deliberately component state and nothing else: navigating to
 * another page unmounts this, so the figures are hidden again on return.
 * Nothing is remembered in the browser or on the server.
 */
export function BalanceReveal({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false)

  if (!shown) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-l-ececea bg-s-ffffff py-12 text-center">
        <EyeOff className="h-6 w-6 text-i-c9c9c6" />
        <div>
          <p className="text-sm font-medium text-i-1f1f1e">Balances are hidden</p>
          <p className="mt-0.5 text-xs text-i-8a8a87">
            They stay hidden until you ask, and hide again when you leave this page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShown(true)}
          className="mt-1 flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
        >
          <Eye className="h-4 w-4" />
          Show balances
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShown(false)}
          className="flex items-center gap-1.5 rounded-lg border border-l-ececea bg-s-ffffff px-3 py-1.5 text-xs font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e"
        >
          <EyeOff className="h-3.5 w-3.5" />
          Hide balances
        </button>
      </div>
      {children}
    </div>
  )
}
