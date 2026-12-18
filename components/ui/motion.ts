/**
 * Shared motion presets, so every screen moves the same way. Spread them onto
 * a `motion.*` element: <motion.div {...MODAL_PANEL}>.
 *
 * All motion respects the OS "reduce motion" setting — see MotionConfig in
 * components/providers.tsx.
 */
import type { Transition } from 'motion/react'

/** Soft, quick spring used for panels and anything that "lands". */
export const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }

/** Easing for fades and small UI (menus, rows). */
export const EASE: Transition = { duration: 0.18, ease: [0.22, 1, 0.36, 1] }

/** The dimmed backdrop behind a modal. */
export const MODAL_OVERLAY = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.18 },
} as const

/** The modal card itself: rises and settles. */
export const MODAL_PANEL = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 8, scale: 0.98 },
  transition: SPRING,
} as const

/** Dropdowns and popovers: a short drop from their trigger. */
export const POPOVER = {
  initial: { opacity: 0, y: -4, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -4, scale: 0.98 },
  transition: EASE,
} as const

/** A page's content when you arrive on it. */
export const PAGE = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
} as const
