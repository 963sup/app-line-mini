/** @publicHttpRoute /api/repository/ */
import { withPrincipal, type Principal } from '../../../composition/auth.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { createRepository as repository, repositoryName } from '../domain/repository.ts'
import { firestoreRepositories } from './persistence.server.ts'
import { isAccountId } from '../../account/contracts/index.ts'
import { jsonEndpoint, resourceFields } from '../../../integrations/http/operation.ts'

async function repositoryScope(subject: string, ownerId: string) {
  const access = await workspaceAccess(subject, ownerId)
  if (!access) return
  return {
    store: firestoreRepositories(identityFirestore()),
    personal: ownerId === subject,
    canCreate: access.canManage,
    version: access.ownerVersion ?? undefined,
  }
}

export async function createRepository(
  { subject }: Principal,
  { ownerId, name }: { ownerId: string; name: string },
) {
  if (!isAccountId(ownerId) || !repositoryName(name)) return { status: 'invalid' }
  const scope = await repositoryScope(subject, ownerId)
  if (!scope?.canCreate) return { status: 'forbidden' }
  const repo = repository(crypto.randomUUID(), name, {
    id: ownerId,
    kind: scope.personal ? 'User' : 'Organization',
  })
  return (await scope.store.create(repo, scope.version))
    ? { status: 'ok', repository: { id: repo.id, name: repo.name } }
    : { status: 'conflict' }
}

export function repositories({ request }: { request: Request }) {
  if (request.method === 'POST') {
    return jsonEndpoint(
      request,
      (raw) => resourceFields(raw, ['ownerId', 'name']),
      (input) => withPrincipal(request, input, createRepository),
    )
  }
  return jsonEndpoint(
    request,
    (raw) => resourceFields(raw, ['ownerId']),
    (input) => withPrincipal(request, input, listRepositories),
  )
}

export async function listRepositories({ subject }: Principal, { ownerId }: { ownerId: string }) {
  const scope = await repositoryScope(subject, ownerId)
  if (!scope) return { status: 'forbidden' } as const
  return {
    status: 'ok',
    canCreate: scope.canCreate,
    repositories: await scope.store.list(ownerId, subject),
  } as const
}
