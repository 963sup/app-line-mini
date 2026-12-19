import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { readPublicProjectSummary as readSummary } from '../../../../contexts/collaboration/project/contracts/application.ts'
import type { Locator } from '../../../../contexts/collaboration/project/contracts/application.ts'

export function readPublicProjectSummary(input: Locator) {
  const store = firestoreProjects(adminFirestore())
  return readSummary(input, ({ ownerId, number }) =>
    store.findByOwnerAndNumber(ownerId, Number(number)),
  )
}
