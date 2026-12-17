/** @publicServerContract */
import { firestoreProjects } from '../../dependencies/project/firestore/project.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'

export function readProjectList(
  ownerId: string,
  subject: string,
  page?: { after?: string; limit: number },
): Promise<Array<{ id: string; ownerId: string; title: string; number: number }>> {
  return firestoreProjects(adminFirestore()).summaries(ownerId, subject, page)
}

export { readProjectDateDeadline } from '../../dependencies/project/firestore/project.server.ts'
export {
  hasOwnedProjects,
  readProjectBindingScope,
} from '../../../infrastructure/persistence/project/firestore/project.server.ts'
