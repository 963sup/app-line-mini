import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../../dependencies/repository/firestore/issue.server.ts'
import { readIssueSelection } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function listIssuesForActor(
  { subject }: Principal,
  input: Parameters<typeof readIssueSelection>[1],
) {
  return readIssueSelection(subject, input, {
    access: (...args) => firestoreRepositories(adminFirestore()).actorAccess(...args),
    list: (access, id, actor, number) =>
      firestoreIssues(adminFirestore()).list({ ...access, id, subject: actor }, number),
  })
}
