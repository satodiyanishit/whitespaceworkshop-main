import { redirect } from 'next/navigation'

/**
 * A task opens as a modal on the Tasks board now. This address is kept so
 * older links — notifications, bookmarks — still land on the right task.
 */
export default async function TaskDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ edit?: string }>
}) {
  const { id } = await params
  const { edit } = await searchParams
  redirect(`/dashboard/tasks?task=${encodeURIComponent(id)}${edit === '1' ? '&edit=1' : ''}`)
}
