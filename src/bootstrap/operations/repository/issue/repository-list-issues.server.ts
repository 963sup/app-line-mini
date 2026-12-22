import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { firestoreIssues } from '../../../dependencies/repository/firestore/repository-issue.server.ts'
import { readIssueSelection } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function listIssuesForActor(
  { subject }: Principal,
  input: Parameters<typeof readIssueSelection>[1],
) {
  return readIssueSelection(subject, input, {
    access: (...args) => firestoreRepositories(adminFirestore()).actorAccess(...args),
    list: (access, id, actor, number, classification) =>
      firestoreIssues(adminFirestore()).list(
        { ...access, id, subject: actor },
        number,
        classification,
      ),
  })
}
