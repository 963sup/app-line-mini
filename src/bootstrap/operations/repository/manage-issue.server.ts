/** @publicServerContract */
import { matchesExpectedSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/issue.server.ts'
import {
  manageIssueAndNotify,
  editIssue,
  type ManageIssueCommand,
} from '../../../contexts/repository/contracts/application.ts'
import type { RepositoryEventBus } from '../../../contexts/repository/contracts/index.ts'
import { findRepositoryIssueId } from './collaboration.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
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
  if (command.action === 'edit') {
    const { readEdit, editMentions, saveEdit } = firestoreIssues(db)
    return editIssue(
      {
        unitOfWork: firestoreUnitOfWork(db),
        events,
        reportDeliveryError: (error) => console.error(error),
        read: readEdit,
        mentions: editMentions,
        save: saveEdit,
      },
      {
        subject,
        ownerId: command.ownerId,
        repositoryId: command.repositoryId,
        issueNumber: command.issueNumber,
      },
      command,
      Date.now(),
    )
  }
  const repositories = firestoreRepositories(db)
  const access = await repositories.actorAccess(command.repositoryId, subject, command.ownerId)
  if (!access) return { status: 'not-found' } as const
  const issues = firestoreIssues(db)
  const expectedNumber = command.action === 'create' ? undefined : command.issueNumber
  let resolved: Exclude<ManageIssueCommand, { action: 'edit' }>
  if (command.action === 'create') resolved = command
  else {
    const { issueNumber } = command
    const id = await readFirestoreSnapshot(db, (scope) =>
      findRepositoryIssueId(scope, command.repositoryId, issueNumber),
    )
    if (!id) return { status: 'not-found' } as const
    resolved = { ...command, id }
  }
  return manageIssueAndNotify(
    resolved,
    {
      canManage: access.triageRole,
      canModerate: access.writeRole,
      canAssignTo: async (id) =>
        (await repositories.readableOwner(command.repositoryId, id)) !== undefined,
    },
    issues.commands({ ...access, id: command.repositoryId, subject }, events, expectedNumber),
    access.ownerId.startsWith('organization:'),
    notify,
    (error) => console.error(error),
  )
}

export function createIssueOperation(
  events: RepositoryEventBus<TransactionScope>,
  notify: () => Promise<unknown>,
) {
  return (actor: Principal, command: Parameters<typeof perform>[1]) =>
    perform(actor, command, events, notify)
}
