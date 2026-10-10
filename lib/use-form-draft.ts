'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Keeps what's been typed in a form, so a refresh (or a closed dialog)
 * doesn't lose it.
 *
 * The draft lives in this browser's localStorage under `key` and never goes
 * near the server. Reading happens after mount, not during render, so the
 * server and client first paint the same markup.
 *
 * Pass `null` as the key to switch persistence off — used when a form is
 * editing an existing record, where the saved values are the truth.
 */
export function useFormDraft<T extends Record<string, unknown>>(key: string | null, initial: T) {
  const [values, setValues] = useState<T>(initial)
  const initialRef = useRef(initial)

  useEffect(() => {
    if (!key) return
    try {
      const raw = window.localStorage.getItem(`wsw:draft:${key}`)
      if (raw) setValues({ ...initialRef.current, ...(JSON.parse(raw) as Partial<T>) })
    } catch {
      // Private window or blocked storage — the form just starts empty.
    }
  }, [key])

  /** Merge a change in and remember it. */
  const update = useCallback(
    (patch: Partial<T>) => {
      setValues((current) => {
        const next = { ...current, ...patch }
        if (key) {
          try {
            window.localStorage.setItem(`wsw:draft:${key}`, JSON.stringify(next))
          } catch {
            // Not being able to remember a draft must never break the form.
          }
        }
        return next
      })
    },
    [key]
  )

  /** Called once the form has been submitted successfully. */
  const clear = useCallback(() => {
    setValues(initialRef.current)
    if (!key) return
    try {
      window.localStorage.removeItem(`wsw:draft:${key}`)
    } catch {
      // Nothing to do.
    }
  }, [key])

  return { values, update, clear }
}
