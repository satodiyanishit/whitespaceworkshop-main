'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Role } from '@prisma/client'
import {
  LayoutDashboard,
  ListTodo,
  FileText,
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
import { motion } from 'motion/react'
import { SPRING } from '@/components/ui/motion'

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
      { href: '/dashboard/quotations', label: 'Quotations', icon: FileText, roles: ['SUPER_ADMIN', 'ADMIN'], count: 'quotations' },
      { href: '/dashboard/clients', label: 'Clients', icon: Building2, roles: ALL },
      { href: '/dashboard/projects', label: 'Projects', icon: FolderKanban, roles: ALL },
      { href: '/dashboard/tasks', label: 'Tasks', icon: SquareCheck, roles: ALL, count: 'tasks' },
      { href: '/dashboard/services', label: 'Services', icon: Layers, roles: ALL },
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

export function Sidebar({ role, counts }: { role: Role; counts: NavCounts }) {
  const pathname = usePathname()
  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href)

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(role)),
  })).filter((g) => g.items.length > 0)

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-5 bg-s-sidebar px-4 backdrop-blur-xl py-5 md:flex">
      <div className="flex items-center gap-2 px-1.5 py-1">
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-s-1f1f1e text-xs font-semibold tracking-tight text-white">
          W
        </span>
        <span className="text-[17px] font-semibold tracking-tight">White Space</span>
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
  )
}
