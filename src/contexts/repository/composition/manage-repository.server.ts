/** @publicHttpRoute /api/repository/manage */
import { repositoryName } from '../domain/repository.ts'
import {
  isResourceField,
  jsonEndpoint,
  resourceFields,
} from '../../../integrations/http/operation.ts'
import { isOrganizationId, organizationScope } from '../../account/contracts/index.ts'
import { firestoreRepositories } from './persistence.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { withPrincipal, type Principal } from '../../../composition/auth.server.ts'
import { workspaceWriteOwner } from '../../../composition/workspace-access.server.ts'

type Target = { id: string; organizationId?: string }

async function changeResource(
  { subject }: Principal,
  { id, organizationId }: Target,
  write: (
    store: ReturnType<typeof firestoreRepositories>,
    ownerId: string,
    id: string,
    version?: number,
  ) => Promise<boolean>,
) {
  if (!isResourceField(id) || (organizationId !== undefined && !isOrganizationId(organizationId)))
    return { status: 'invalid' }
  const owner = await workspaceWriteOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' }
  const changed = await write(firestoreRepositories(identityFirestore()), owner.id, id, owner.version)
  return { status: changed ? 'ok' : 'conflict' }
}

export async function renameRepository(actor: Principal, input: Target & { name: string }) {
  const normalized = repositoryName(input.name)
  if (!normalized) return { status: 'invalid' }
  return changeResource(actor, input, (store, owner, id, version) =>
    store.rename(owner, id, normalized, version),
  )
}

export function deleteRepository(actor: Principal, input: Target) {
  return changeResource(actor, input, (store, owner, id, version) =>
    store.remove(owner, id, version),
  )
}

export function setRepositoryArchived(actor: Principal, input: Target, archived: boolean) {
  return changeResource(actor, input, (store, owner, id, version) =>
    store.setArchived(owner, id, archived, version),
  )
}

export function manageRepository({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    (value) => {
      const { action, id } = resourceFields(value, ['action', 'id'])
      const target = { id, ...organizationScope(value) }
      if (action === 'delete' || action === 'archive' || action === 'unarchive')
        return { action, target } as const
      if (action !== 'rename') throw new Error('無效的資源操作')
      return { action, target, ...resourceFields(value, ['name']) } as const
    },
    (input) =>
      withPrincipal(request, input, (actor, command) => {
        switch (command.action) {
          case 'delete':
            return deleteRepository(actor, command.target)
          case 'archive':
            return setRepositoryArchived(actor, command.target, true)
          case 'unarchive':
            return setRepositoryArchived(actor, command.target, false)
          case 'rename':
            return renameRepository(actor, { ...command.target, name: command.name })
        }
      }),
  )
}
