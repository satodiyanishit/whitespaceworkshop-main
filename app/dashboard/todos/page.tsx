import { listTodos } from '@/lib/actions/todos'
import { TodoList } from '@/components/modules/todos/todo-list'

export default async function TodosPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>
}) {
  const { sort } = await searchParams
  const order = sort === 'priority' ? 'priority' : 'deadline'
  // Everyone's list is their own, so priority and the sort are open to all
  // three roles — there is nothing here one user could learn about another.
  const todos = await listTodos(order)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-[#26251F]">To-do list</h1>
        <p className="mt-0.5 text-sm text-[#8A8778]">
          Your personal list — only you can see it. Nearest deadline stays on top.
        </p>
      </div>

      <TodoList
        sort={order}
        todos={todos.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          deadline: t.deadline,
          hasTime: t.hasTime,
          priority: t.priority,
          isDone: t.isDone,
          createdAt: t.createdAt,
        }))}
      />
    </div>
  )
}
