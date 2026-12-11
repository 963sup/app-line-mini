import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import {
  manageProjectTask,
  projectTaskAccess,
  type ProjectTask,
  type ProjectTaskCommand,
} from '../../../../contexts/project/contracts/application.ts'
import type { TaskRequest } from '../../../../contexts/project/contracts/operations/task/task.contract.ts'
import type { ProjectTaskStore } from '../../../../contexts/project/contracts/persistence.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  projectTaskStore,
  listNativeTasks,
  listUserTasks,
  userTaskStore,
} from '../../../../infrastructure/persistence/project/firestore/task.server.ts'
import { readRepositorySummary } from '../../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'

/** Resolve the current owner and task scope within the same transaction as the read or write. */
export async function performTask(
  { subject }: Principal,
  input: TaskRequest,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const { action, ownerId, repositoryId } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (txScope) => {
      if (repositoryId === undefined) {
        if (ownerId !== subject) return { status: 'not-found' } as const
        const ownerAccess = await readResourceOwnerAccess(subject, ownerId, txScope)
        if (!ownerAccess?.canManage) return { status: 'forbidden' } as const
        if (action === 'list')
          return taskPage(await listUserTasks(db, tx, ownerId, input.cursor), true)
        return writeTask(
          input,
          { canManage: ownerAccess.canManage, archived: false },
          userTaskStore(db, tx, ownerId, input.id),
        )
      }
      const repository = await readRepositorySummary(txScope, repositoryId, subject)
      if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
      const access = {
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
      }
      const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
      const eligibility = projectTaskAccess(access)
      if (!eligibility.canRead) return { status: 'forbidden' } as const
      if (action === 'list')
        return taskPage(await listNativeTasks(db, tx, scope, input.cursor), eligibility.canWrite)
      return writeTask(input, access, projectTaskStore(db, tx, { ...scope, id: input.id }))
    }),
  )
}

function taskPage(page: { records: ProjectTask[]; nextCursor: string | null }, canWrite: boolean) {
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

async function writeTask(
  input: Exclude<TaskRequest, { action: 'list' }>,
  access: Parameters<typeof manageProjectTask>[1],
  store: ProjectTaskStore,
) {
  let command: ProjectTaskCommand
  switch (input.action) {
    case 'create':
      command = { action: 'create', task: { id: input.id, title: input.title, dueOn: input.date } }
      break
    case 'complete':
    case 'delete':
      command = { action: input.action, now: Date.now() }
      break
    default:
      command = input
  }
  const result = await manageProjectTask(command, access, store)
  return { status: result.status }
}
