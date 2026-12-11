/** @publicServerContract */
import { matchesExpectedSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/issue.server.ts'
import {
  manageIssue,
  type ManageIssueCommand,
} from '../../../contexts/repository/contracts/application.ts'
import type { RepositoryEventBus } from '../../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

async function perform(
  { subject }: Principal,
  command: ManageIssueCommand<{ issueNumber: number }> & {
    ownerId: string
    repositoryId: string
    expectedSubject?: string
  },
  events: RepositoryEventBus<TransactionScope>,
  notify: () => Promise<unknown>,
) {
  if (!matchesExpectedSubject(subject, command.expectedSubject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const repositories = firestoreRepositories(db)
  const access = await repositories.actorAccess(command.repositoryId, subject, command.ownerId)
  if (!access) return { status: 'not-found' } as const
  const issues = firestoreIssues(db)
  const expectedNumber = command.action === 'create' ? undefined : command.issueNumber
  let resolved: ManageIssueCommand
  if (command.action === 'create') resolved = command
  else {
    const { issueNumber } = command
    const id = await db.runTransaction(
      (transaction) => issues.findIssueId(transaction, command.repositoryId, issueNumber),
      { readOnly: true },
    )
    if (!id) return { status: 'not-found' } as const
    resolved = { ...command, id }
  }
  const result = await manageIssue(
    resolved,
    {
      canManage: access.triageRole,
      canModerate: access.writeRole,
      canAssignTo: async (id) =>
        (await repositories.readableOwner(command.repositoryId, id)) !== undefined,
    },
    issues.commands({ ...access, id: command.repositoryId, subject }, events, expectedNumber),
  )
  if (
    command.action === 'close' &&
    result.status === 'ok' &&
    access.ownerId.startsWith('organization:')
  ) {
    try {
      await notify()
    } catch (error) {
      console.error(error)
    }
  }
  return result
}

export function createIssueOperation(
  events: RepositoryEventBus<TransactionScope>,
  notify: () => Promise<unknown>,
) {
  return (actor: Principal, command: Parameters<typeof perform>[1]) =>
    perform(actor, command, events, notify)
}
