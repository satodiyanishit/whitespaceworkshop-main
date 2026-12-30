import { auth } from '@/lib/auth'
import { listTasks, getTaskDetail } from '@/lib/actions/tasks'
import { listProjects, listAssignableUsers } from '@/lib/actions/projects'
import { listServices } from '@/lib/actions/services'
import { TaskBoard } from '@/components/modules/tasks/task-board'
import { TASK_SORTS, type TaskSort } from '@/lib/validations/task'

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string
    mine?: string
    assignee?: string
    sort?: string
    task?: string
    edit?: string
  }>
}) {
  const { type, mine, assignee, sort, task: taskId, edit } = await searchParams
  // Anything but a known order falls back to newest first.
  const activeSort: TaskSort = TASK_SORTS.includes(sort as TaskSort) ? (sort as TaskSort) : 'newest'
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
  })
  // ?task=<id> opens that task in the modal. getTaskDetail returns null for a
  // task this person can't see (or one that's been deleted), so nothing opens.
  const openTask = taskId ? await getTaskDetail(taskId) : null

  // Retired services stay out of the picker but remain on existing tasks.
  const services = await listServices({ activeOnly: true })

  return (
    <div>
      <TaskBoard
        canAssign={canAssign}
        canDelete={canDelete}
        currentUserId={userId}
        activeType={activeType ?? null}
        onlyMine={onlyMine}
        activeAssignee={activeAssignee}
        activeSort={activeSort}
        showAssigneeFilter={!isEmployee}
        openTaskEditing={edit === '1'}
        openTask={
          openTask && {
            id: openTask.id,
            title: openTask.title,
            description: openTask.description,
            status: openTask.status,
            priority: openTask.priority,
            dueDate: openTask.dueDate,
            createdAt: openTask.createdAt,
            assignees: openTask.assignees.map((a) => ({ id: a.user.id, name: a.user.name })),
            project: {
              id: openTask.project.id,
              title: openTask.project.title,
              type: openTask.project.type,
              status: openTask.project.status,
              deadline: openTask.project.deadline,
              clientId: openTask.project.client.id,
              clientName: openTask.project.client.name,
            },
          }
        }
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
          createdAt: t.createdAt,
          projectId: t.projectId,
          projectTitle: t.project.title,
          projectType: t.project.type,
          assignees: t.assignees.map((a) => ({ id: a.user.id, name: a.user.name })),
        }))}
      />
    </div>
  )
}
