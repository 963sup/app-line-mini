/** @publicHttpRoute /api/project/create-project */
import { projectTitle } from '../domain/project.ts'
import { parseCreateProject } from '../adapters/in/create-project.input.ts'
import { createHash } from 'node:crypto'
import { withPrincipal, type Principal } from '../../../composition/auth.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { isResourceField, jsonEndpoint } from '../../../integrations/http/operation.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'

import { workspaceWriteOwner } from '../../../composition/workspace-access.server.ts'
import { isOrganizationId } from '../../account/contracts/index.ts'

export function postCreateProject({ request }: { request: Request }) {
  return jsonEndpoint(request, parseCreateProject, (input) =>
    withPrincipal(request, input, createProject),
  )
}

export async function createProject(
  { subject }: Principal,
  {
    title,
    requestId,
    organizationId,
  }: { title: string; requestId: string; organizationId?: string },
) {
  const normalizedTitle = projectTitle(title)
  if (
    !normalizedTitle ||
    !isResourceField(requestId) ||
    (organizationId !== undefined && !isOrganizationId(organizationId))
  )
    return { status: 'invalid' }
  const owner = await workspaceWriteOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' }
  const id = createHash('sha256')
    .update(
      JSON.stringify(organizationId ? [subject, organizationId, requestId] : [subject, requestId]),
    )
    .digest('hex')
  const store = firestoreProjects(identityFirestore())
  const project = await store.create(owner.id, id, normalizedTitle, owner.version)
  return project?.title === normalizedTitle ? { status: 'ok', project } : { status: 'conflict' }
}
