'use client'

import { SessionProvider } from 'next-auth/react'
import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      {/* "user": animations step aside for anyone with reduce-motion turned on. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </SessionProvider>
  )
}
