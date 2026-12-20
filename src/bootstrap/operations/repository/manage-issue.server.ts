/** @publicServerContract */
import type { Principal } from '../../../core/identity/principal.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/issue.server.ts'
import { operateIssue } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { RepositoryEventBus } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { findRepositoryIssueId } from './collaboration.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export function createIssueOperation(
  events: RepositoryEventBus<TransactionScope>,
  notify: () => Promise<unknown>,
) {
  const report = (error: unknown) => console.error(error)
  return ({ subject }: Principal, command: Parameters<typeof operateIssue>[1]) =>
    operateIssue(subject, command, {
      access: (...args) => firestoreRepositories(adminFirestore()).actorAccess(...args),
      readableOwner: (id, actor) =>
        firestoreRepositories(adminFirestore()).readableOwner(id, actor),
      issueId: (id, number) =>
        readFirestoreSnapshot(adminFirestore(), (scope) =>
          findRepositoryIssueId(scope, id, number),
        ),
      edits: () => {
        const db = adminFirestore()
        const { readEdit, editMentions, saveEdit } = firestoreIssues(db)
        return {
          unitOfWork: firestoreUnitOfWork(db),
          events,
          reportDeliveryError: report,
          read: readEdit,
          mentions: (scope, id, body) => editMentions(scope, id, body, subject),
          save: saveEdit,
        }
      },
      commands: (access, number) =>
        firestoreIssues(adminFirestore()).commands(
          { ...access, id: command.repositoryId, subject },
          events,
          number,
        ),
      now: Date.now,
      notify,
      report,
    })
}
