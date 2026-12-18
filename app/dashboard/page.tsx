import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { getDashboardData } from '@/lib/actions/dashboard'
import { DashboardView } from '@/components/modules/dashboard/dashboard-view'

/** Greeting by the studio's clock, not the server's. */
function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date())
  )
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default async function DashboardHomePage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const data = await getDashboardData()

  return <DashboardView data={data} greeting={greeting()} />
}
