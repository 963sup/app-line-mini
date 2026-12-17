import { createHash } from 'node:crypto'
import type { Principal } from '../../account/principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { createProject } from '../../../../contexts/project/contracts/application.ts'
import type { CreateProjectInput } from '../../../../contexts/project/contracts/application.ts'

export function createProjectForActor({ subject }: Principal, input: CreateProjectInput) {
  return createProject(subject, input, resolveResourceWriteOwner, (owner, title) => {
    const { organizationId, requestId } = input
    const id = createHash('sha256')
      .update(
        JSON.stringify(
          organizationId ? [subject, organizationId, requestId] : [subject, requestId],
        ),
      )
      .digest('hex')
    return firestoreProjects(adminFirestore()).create(owner.id, id, title, owner.version)
  })
}
