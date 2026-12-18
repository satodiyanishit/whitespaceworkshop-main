'use client'

import { motion } from 'motion/react'
import { PAGE } from '@/components/ui/motion'

/**
 * Re-mounts on every move between dashboard pages (not on filter or ?task=
 * changes, which stay on the same page), so each page fades up as it arrives.
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <motion.div {...PAGE}>{children}</motion.div>
}
