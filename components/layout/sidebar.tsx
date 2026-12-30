'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Role } from '@prisma/client'
import {
  LayoutDashboard,
  ListTodo,
  FileText,
  ReceiptText,
  BookOpenCheck,
  Building2,
  FolderKanban,
  SquareCheck,
  Layers,
  Wallet,
  UserCog,
  History,
  Trash2,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { MODAL_OVERLAY, SPRING } from '@/components/ui/motion'

export type NavCounts = { todos: number; tasks: number; quotations: number; team: number }

type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  roles: readonly Role[]
  count?: keyof NavCounts
}

const ALL: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE']

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
      { href: '/dashboard/todos', label: 'Todo list', icon: ListTodo, roles: ALL, count: 'todos' },
    ],
  },
  {
    label: 'Studio',
    items: [
      { href: '/dashboard/clients', label: 'Clients', icon: Building2, roles: ALL },
      { href: '/dashboard/projects', label: 'Projects', icon: FolderKanban, roles: ALL },
      { href: '/dashboard/tasks', label: 'Tasks', icon: SquareCheck, roles: ALL, count: 'tasks' },
      { href: '/dashboard/services', label: 'Services', icon: Layers, roles: ALL },
    ],
  },
  {
    // The document system — Super Admin only (proxy.ts and every action agree).
    label: 'Billing',
    items: [
      { href: '/dashboard/quotations', label: 'Quotations', icon: FileText, roles: ['SUPER_ADMIN'], count: 'quotations' },
      { href: '/dashboard/invoices', label: 'Invoices', icon: ReceiptText, roles: ['SUPER_ADMIN'] },
      { href: '/dashboard/ledger', label: 'Ledger', icon: BookOpenCheck, roles: ['SUPER_ADMIN'] },
    ],
  },
  {
    label: 'Admin',
    items: [
      { href: '/dashboard/finance', label: 'Finance', icon: Wallet, roles: ['SUPER_ADMIN'] },
      { href: '/dashboard/team', label: 'Team & Roles', icon: UserCog, roles: ['SUPER_ADMIN'], count: 'team' },
      { href: '/dashboard/activity', label: 'Activity Log', icon: History, roles: ['SUPER_ADMIN'] },
      { href: '/dashboard/recycle-bin', label: 'Recycle Bin', icon: Trash2, roles: ['SUPER_ADMIN'] },
    ],
  },
]

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  count,
}: {
  href: string
  label: string
  icon: LucideIcon
  active: boolean
  count?: number
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex h-9 items-center gap-2.5 rounded-[9px] px-2.5 text-[13.5px] text-i-1f1f1e transition-colors ${
        active ? 'font-medium' : 'hover:bg-s-ffffff/50'
      }`}
    >
      {/* One shared pill: it slides from the old page's link to the new one. */}
      {active && (
        <motion.span
          layoutId="sidebar-active"
          transition={SPRING}
          className="absolute inset-0 rounded-[9px] bg-s-86d47e shadow-[0_1px_3px_rgba(120,95,60,.12)]"
        />
      )}
      <Icon className="relative h-4 w-4 shrink-0" />
      <span className="relative flex-1 truncate">{label}</span>
      {!!count && (
        <span
          className={`relative rounded-md px-1.5 py-px text-[11px] tabular-nums ${
            active ? 'bg-s-1f1f1e text-white' : 'bg-s-ececea text-i-6e6e6b'
          }`}
        >
          {count}
        </span>
      )}
    </Link>
  )
}

export function Sidebar({
  role,
  counts,
  open = false,
  onClose,
}: {
  role: Role
  counts: NavCounts
  /** Below `lg`, whether the drawer is showing. */
  open?: boolean
  onClose?: () => void
}) {
  const pathname = usePathname()
  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href)

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(role)),
  })).filter((g) => g.items.length > 0)

  return (
    <>
      {/* Drawer backdrop, below lg only. */}
      <AnimatePresence>
        {open && (
          <motion.div
            {...MODAL_OVERLAY}
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 z-40 bg-s-overlay/40 lg:hidden"
          />
        )}
      </AnimatePresence>
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-[264px] max-w-[85vw] shrink-0 flex-col gap-5 bg-s-f7f7f6 px-4 py-5 shadow-xl transition-transform duration-300 ease-out lg:static lg:z-auto lg:w-60 lg:max-w-none lg:translate-x-0 lg:bg-s-sidebar lg:shadow-none lg:backdrop-blur-xl ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex items-center gap-2 px-1.5 py-1">
        <Link href="/dashboard" className="block" aria-label="White Space Workshop — dashboard">
          <Image
            src="/brand/wsw-logo.png"
            alt="White Space Workshop"
            width={1600}
            height={468}
            priority
            className="h-auto w-[150px]"
          />
        </Link>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="rounded-md p-1.5 text-i-6e6e6b transition hover:bg-s-ffffff/60 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-[18px] overflow-y-auto">
        {groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            <div className="px-2.5 pb-1.5 text-xs text-i-8a8a87">{g.label}</div>
            {g.items.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={isActive(item.href)}
                count={item.count ? counts[item.count] : undefined}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-0.5">
        <NavLink
          href="/dashboard/settings"
          label="Settings"
          icon={Settings}
          active={isActive('/dashboard/settings')}
        />
      </div>
    </aside>
    </>
  )
}
