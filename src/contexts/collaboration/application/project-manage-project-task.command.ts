import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { ProjectFieldDefinition } from '../domain/project-tracking-project-field.entity.ts'
import {
  isRetainedProjectItem,
  taskDraftFields,
} from '../domain/project-planning-project-item.entity.ts'
import type { StoredProjectItem } from '../domain/project-planning-project-item.entity.ts'
import {
  changeProjectTask,
  isRetainedTask,
  matchesTaskMove,
} from '../domain/project-planning-task.aggregate.ts'
import type {
  ProjectTask,
  ProjectTaskCommand,
  TaskMoveIntent,
} from '../domain/project-planning-task.aggregate.ts'
import type {
  PreparePersonalTaskDraft,
  ProjectTaskStore,
} from '../ports/outbound/project-task-store.out-port.ts'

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
    return current && isRetainedTask(current)
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  if (current?.movedTo) return { status: 'not-found' } as const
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
    | ({ action: 'move-to-project'; id: string; repositoryId?: undefined } & TaskMoveIntent)
  )
type RepositoryTaskScope = { ownerId: string; repositoryId: string; ownerGeneration: number }
type TaskPage = { records: Array<ProjectTask>; nextCursor: string | null }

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

type DirectTaskPorts = {
  now: () => number
  personalAccess: (ownerId: string) => Promise<{ canManage: boolean } | undefined>
  repositoryAccess: (id: string) => Promise<
    | {
        ownerId: string
        ownerGeneration: number
        archived: boolean
        ownerAccess?: { canManage: boolean }
      }
    | undefined
  >
  personalList: (ownerId: string, cursor?: string) => Promise<TaskPage>
  repositoryList: (scope: RepositoryTaskScope, cursor?: string) => Promise<TaskPage>
  personalStore: (ownerId: string, id: string) => ProjectTaskStore
  preparePersonalTaskDraft: PreparePersonalTaskDraft
  repositoryStore: (scope: RepositoryTaskScope & { id: string }) => ProjectTaskStore
}

/** Reject a stale principal before opening a transaction or joining the scheduler's attempt. */
export async function operateTaskForActor(
  subject: string,
  input: DirectTaskIntent & { subject: string },
  run: UnitOfWork['run'],
  dependencies: (scope: TransactionScope) => DirectTaskPorts,
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  return run((scope) => operateDirectTask(subject, input, dependencies(scope)))
}

/** Direct tasks use either the authenticated user's scope or a currently authorized repository. */
export async function operateDirectTask(
  subject: string,
  input: DirectTaskIntent,
  ports: DirectTaskPorts,
) {
  const { action, ownerId, repositoryId } = input
  async function executeDirectTaskCommand(access: RepositoryAccess, store: ProjectTaskStore) {
    if (input.action === 'list' || input.action === 'move-to-project')
      throw Error('Not a direct task command')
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
    if (action === 'move-to-project')
      return movePersonalTask(
        input,
        ports.personalStore(ownerId, input.id),
        ports.preparePersonalTaskDraft,
      )
    return executeDirectTaskCommand(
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
  return executeDirectTaskCommand(access, ports.repositoryStore({ ...scope, id: input.id }))
}

/** A named handover, not a copy or a bulk migration. The caller provides one atomic attempt. */
async function movePersonalTask(
  intent: TaskMoveIntent & { id: string },
  store: ProjectTaskStore,
  prepare: PreparePersonalTaskDraft,
) {
  const task = await store.read()
  if (!task) return { status: 'not-found' } as const
  if (task.id !== intent.id || !matchesTaskMove(task, intent))
    return { status: 'conflict' } as const
  const destination = await prepare(task, intent)
  if (!destination) return { status: 'conflict' } as const
  if (task.movedTo) {
    return destination.itemId === task.movedTo.itemId && !destination.commit
      ? ({ status: 'ok', itemId: destination.itemId } as const)
      : ({ status: 'conflict' } as const)
  }
  if (!destination.commit) return { status: 'conflict' } as const
  destination.commit()
  store.save({
    ...task,
    movedTo: {
      projectId: intent.projectId,
      dateFieldId: intent.dateFieldId,
      itemId: destination.itemId,
    },
  })
  return { status: 'ok', itemId: destination.itemId } as const
}

/** A retry follows the receipt to its current, still-readable item. No replacement draft is created. */
export function preparePersonalTaskDraft(
  subject: string,
  ports: {
    project: (
      id: string,
    ) => Promise<{ ownerId: string; lifecycle?: { closed: boolean } } | undefined>
    itemId: (owner: string, taskId: string) => string
    item: (projectId: string, itemId: string) => Promise<StoredProjectItem | undefined>
    issue: (id: string) => Promise<{ title: string } | undefined>
    fields: (projectId: string) => Promise<ReadonlyArray<ProjectFieldDefinition>>
    create: (
      projectId: string,
      itemId: string,
      draft: Extract<StoredProjectItem, { kind: 'draft' }>,
    ) => void
  },
): PreparePersonalTaskDraft {
  return async (task, intent) => {
    const { projectId } = intent
    const target = await ports.project(projectId)
    if (!target || target.ownerId !== subject) return
    const itemId = ports.itemId(subject, task.id)
    const existing = await ports.item(projectId, itemId)
    if (task.movedTo) {
      if (task.movedTo.itemId !== itemId || !isRetainedProjectItem(existing)) return
      if (existing.kind === 'issue' && !(await ports.issue(existing.issueId))) return
      return { itemId }
    }
    if (target.lifecycle?.closed || existing) return
    const fieldValues = taskDraftFields(await ports.fields(projectId), intent)
    if (!fieldValues) return
    return {
      itemId,
      commit: () =>
        ports.create(projectId, itemId, { kind: 'draft', title: task.title, fieldValues }),
    }
  }
}
