/** @publicHttpRoute /api/project/manage */
import { projectTitle } from '../domain/project.ts'
import { parseManageProject } from '../adapters/in/manage-project.input.ts'
import { isResourceField, jsonEndpoint } from '../../../integrations/http/operation.ts'
import { isOrganizationId } from '../../account/contracts/index.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { withPrincipal, type Principal } from '../../../composition/auth.server.ts'
import { workspaceWriteOwner } from '../../../composition/workspace-access.server.ts'

type Target = { id: string; organizationId?: string }

async function changeResource(
  { subject }: Principal,
  { id, organizationId }: Target,
  write: (
    store: ReturnType<typeof firestoreProjects>,
    ownerId: string,
    id: string,
    version?: number,
  ) => Promise<boolean>,
) {
  if (!isResourceField(id) || (organizationId !== undefined && !isOrganizationId(organizationId)))
    return { status: 'invalid' }
  const owner = await workspaceWriteOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' }
  const changed = await write(firestoreProjects(identityFirestore()), owner.id, id, owner.version)
  return { status: changed ? 'ok' : 'conflict' }
}

export async function renameProject(actor: Principal, input: Target & { title: string }) {
  const normalized = projectTitle(input.title)
  if (!normalized) return { status: 'invalid' }
  return changeResource(actor, input, (store, owner, id, version) =>
    store.rename(owner, id, normalized, version),
  )
}

export function deleteProject(actor: Principal, input: Target) {
  return changeResource(actor, input, (store, owner, id, version) =>
    store.remove(owner, id, version),
  )
}

export function manageProject({ request }: { request: Request }) {
  return jsonEndpoint(request, parseManageProject, (input) =>
    withPrincipal(request, input, performProjectChange),
  )
}

export function performProjectChange(
  actor: Principal,
  command: ReturnType<typeof parseManageProject>,
) {
  if ('version' in command && typeof command.version === 'number') {
    return changeResource(actor, command.target, (store, owner, id, ownerVersion) =>
      store.setClosed(owner, id, command.action === 'close', command.version!, ownerVersion),
    )
  }
  return command.action === 'delete'
    ? deleteProject(actor, command.target)
    : renameProject(actor, { ...command.target, title: command.title })
}
