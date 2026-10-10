import { auth } from '@/lib/auth'
import { listTasks } from '@/lib/actions/tasks'
import { listProjects, listAssignableUsers } from '@/lib/actions/projects'
import { listServices } from '@/lib/actions/services'
import { TaskBoard } from '@/components/modules/tasks/task-board'

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; mine?: string; sort?: string; assignee?: string }>
}) {
  const { type, mine, sort, assignee } = await searchParams
  const session = await auth()
  const userId = session!.user.id
  // An Employee's board is their own tasks, so filtering it by someone else
  // could only ever come back empty — they don't get that control.
  const isEmployee = session?.user?.role === 'EMPLOYEE'
  // Everyone can assign work; only Admins and above can delete a task.
  const canAssign = true
  const canDelete = !isEmployee

  // Projects feed the create form's picker.
  const projects = await listProjects()
  const assignableUsers = await listAssignableUsers()
  const onlyMine = mine === '1'

  const TYPES = ['ARCHITECTURE', 'INTERIOR', 'BRANDING'] as const
  const activeType = TYPES.includes(type as (typeof TYPES)[number])
    ? (type as (typeof TYPES)[number])
    : undefined
  const order = sort === 'priority' || sort === 'assignee' ? sort : 'created'

  // An id only counts if it's someone on the team — anything else in the URL
  // is ignored rather than passed through to the query.
  const activeAssignee =
    assignee === 'unassigned'
      ? 'unassigned'
      : assignableUsers.some((u) => u.id === assignee)
        ? assignee!
        : null

  const tasks = await listTasks({
    projectType: activeType,
    // "Only mine" is the same filter pointed at yourself, so one wins: the
    // explicit pick, since that's the control the user just used.
    assigneeId:
      activeAssignee && activeAssignee !== 'unassigned'
        ? activeAssignee
        : onlyMine
          ? userId
          : undefined,
    unassigned: activeAssignee === 'unassigned',
    sort: order,
  })
  // Retired services stay out of the picker but remain on existing tasks.
  const services = await listServices({ activeOnly: true })

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-[#26251F]">Tasks</h1>
        <p className="mt-0.5 text-sm text-[#8A8778]">
          {canDelete
            ? 'Every task belongs to a project. Drag a card to change its stage.'
            : 'Tasks on your projects. Drag a card to change its stage, or hand one to someone else.'}
        </p>
      </div>

      <TaskBoard
        canAssign={canAssign}
        canDelete={canDelete}
        currentUserId={userId}
        activeType={activeType ?? null}
        onlyMine={onlyMine}
        sort={order}
        activeAssignee={activeAssignee}
        showAssigneeFilter={!isEmployee}
        assignableUsers={assignableUsers}
        services={services.map((s) => ({ id: s.id, name: s.name, description: s.description }))}
        projects={projects.map((p) => ({
          id: p.id,
          title: p.title,
          clientName: p.client.name,
        }))}
        tasks={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          projectId: t.projectId,
          projectTitle: t.project.title,
          assignees: t.assignees.map((a) => ({ id: a.user.id, name: a.user.name })),
        }))}
      />
    </div>
  )
}
