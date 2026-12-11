import {
  changeProjectTask,
  type ProjectTaskCommand,
  type ProjectTask,
} from '../../../domain/task/task.ts'
import type { ProjectTaskStore } from '../../ports/out/task/task-store.ts'

type RepositoryAccess = { canManage: boolean; archived: boolean }

/** Read and write eligibility for repository-scoped tasks. */
export function projectTaskAccess({ canManage, archived }: RepositoryAccess) {
  return { canRead: canManage, canWrite: canManage && !archived }
}

/** A Project worklist adopts source facts after authorization, without choosing or changing a Project container. */
export async function manageProjectTask(
  command: ProjectTaskCommand,
  access: RepositoryAccess,
  store: ProjectTaskStore,
) {
  const { canRead, canWrite } = projectTaskAccess(access)
  if (command.action === 'read' ? !canRead : !canWrite) return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current && current.deletedAt === undefined
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  if (
    !current &&
    (command.action === 'edit' ||
      command.action === 'reopen' ||
      command.action === 'delete' ||
      (command.action === 'complete' && !command.confirmed))
  )
    return { status: 'not-found' } as const
  const record = changeProjectTask(current, command)
  if (!record?.title.trim()) return { status: 'invalid' } as const
  if (record !== current) store.save(record)
  return { status: 'ok', record } as const
}

type TaskScope = { ownerId: string; repositoryId?: string }
type DirectTaskIntent = TaskScope &
  (
    | { action: 'list'; cursor?: string }
    | { action: 'create'; id: string; title: string; date: string | null }
    | {
        action: 'edit'
        id: string
        title: string
        date: string | null
        expectedTitle: string
        expectedDate: string | null
      }
    | { action: 'complete'; id: string }
    | { action: 'reopen'; id: string }
    | { action: 'delete'; id: string }
  )
type RepositoryTaskScope = { ownerId: string; repositoryId: string; ownerGeneration: number }
type TaskPage = { records: ProjectTask[]; nextCursor: string | null }

function taskPage(page: TaskPage, canWrite: boolean) {
  return {
    status: 'ok',
    rows: page.records.map((row) => ({
      id: row.id,
      title: row.title,
      date: row.dueOn ?? null,
      completed: row.completedAt !== undefined,
    })),
    nextCursor: page.nextCursor,
    canWrite,
  } as const
}

/** Direct tasks use either the authenticated user's scope or a currently authorized repository. */
export async function operateDirectTask(
  subject: string,
  input: DirectTaskIntent,
  ports: {
    now(): number
    personalAccess(ownerId: string): Promise<{ canManage: boolean } | undefined>
    repositoryAccess(id: string): Promise<
      | {
          ownerId: string
          ownerGeneration: number
          archived: boolean
          ownerAccess?: { canManage: boolean }
        }
      | undefined
    >
    personalList(ownerId: string, cursor?: string): Promise<TaskPage>
    repositoryList(scope: RepositoryTaskScope, cursor?: string): Promise<TaskPage>
    personalStore(ownerId: string, id: string): ProjectTaskStore
    repositoryStore(scope: RepositoryTaskScope & { id: string }): ProjectTaskStore
  },
) {
  const { action, ownerId, repositoryId } = input
  async function write(access: RepositoryAccess, store: ProjectTaskStore) {
    if (input.action === 'list') throw Error('List is not a task command')
    const command: ProjectTaskCommand =
      input.action === 'create'
        ? { action: 'create', task: { id: input.id, title: input.title, dueOn: input.date } }
        : input.action === 'complete' || input.action === 'delete'
          ? { action: input.action, now: ports.now() }
          : input.action === 'reopen'
            ? { action: 'reopen' }
            : input
    return { status: (await manageProjectTask(command, access, store)).status }
  }
  if (repositoryId === undefined) {
    if (ownerId !== subject) return { status: 'not-found' } as const
    const owner = await ports.personalAccess(ownerId)
    if (!owner?.canManage) return { status: 'forbidden' } as const
    if (action === 'list') return taskPage(await ports.personalList(ownerId, input.cursor), true)
    return write(
      { canManage: owner.canManage, archived: false },
      ports.personalStore(ownerId, input.id),
    )
  }
  const repository = await ports.repositoryAccess(repositoryId)
  if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
  const access = {
    canManage: repository.ownerAccess?.canManage === true,
    archived: repository.archived,
  }
  const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
  const eligibility = projectTaskAccess(access)
  if (!eligibility.canRead) return { status: 'forbidden' } as const
  if (action === 'list')
    return taskPage(await ports.repositoryList(scope, input.cursor), eligibility.canWrite)
  return write(access, ports.repositoryStore({ ...scope, id: input.id }))
}
