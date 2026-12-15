import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import type { Principal } from '../../account/principal.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { manageProject } from '../../../../contexts/project/contracts/application.ts'
import type { ProjectChange } from '../../../../contexts/project/contracts/application.ts'

export function performProjectChange(actor: Principal, command: ProjectChange) {
  return manageProject(actor.subject, command, resolveResourceWriteOwner, (owner, change) => {
    const store = firestoreProjects(adminFirestore())
    if (change.action === 'rename')
      return store.rename(owner.id, change.id, change.title, owner.version)
    if (change.action === 'delete') return store.remove(owner.id, change.id, owner.version)
    return store.setClosed(
      owner.id,
      change.id,
      change.action === 'close',
      change.expectedVersion,
      owner.version,
    )
  })
}
