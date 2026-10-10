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
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#E8E5DC] bg-white py-12 text-center">
        <EyeOff className="h-6 w-6 text-[#C9C6B8]" />
        <div>
          <p className="text-sm font-medium text-[#26251F]">Balances are hidden</p>
          <p className="mt-0.5 text-xs text-[#8A8778]">
            They stay hidden until you ask, and hide again when you leave this page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShown(true)}
          className="mt-1 flex items-center gap-1.5 rounded-lg bg-[#C1502E] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#A8431F]"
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
          className="flex items-center gap-1.5 rounded-lg border border-[#E8E5DC] bg-white px-3 py-1.5 text-xs font-medium text-[#6B6858] transition hover:border-[#C1502E]/40 hover:text-[#C1502E]"
        >
          <EyeOff className="h-3.5 w-3.5" />
          Hide balances
        </button>
      </div>
      {children}
    </div>
  )
}
