import { type Principal } from '../../account/principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import {
  createRepository as repository,
  repositoryName,
} from '../../../../contexts/repository/contracts/application.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { isAccountId } from '../../../../contexts/account/contracts/index.ts'

async function repositoryScope(subject: string, ownerId: string) {
  const access = await readResourceOwnerAccess(subject, ownerId)
  if (!access) return
  return {
    store: firestoreRepositories(adminFirestore()),
    personal: ownerId === subject,
    canCreate: access.canManage,
    version: access.ownerVersion ?? undefined,
  }
}

export async function createRepository(
  { subject }: Principal,
  { ownerId, name, requestId }: { ownerId: string; name: string; requestId?: string },
) {
  if (!isAccountId(ownerId) || !repositoryName(name)) return { status: 'invalid' } as const
  const scope = await repositoryScope(subject, ownerId)
  if (!scope?.canCreate) return { status: 'forbidden' } as const
  const repo = repository(crypto.randomUUID(), name, {
    id: ownerId,
    kind: scope.personal ? 'User' : 'Organization',
  })
  const created = await scope.store.create(repo, subject, scope.version, requestId)
  return created
    ? ({ status: 'ok', repository: created } as const)
    : ({ status: 'conflict' } as const)
}

export async function listRepositories(
  { subject }: Principal,
  { ownerId, teamId, repositoryId }: { ownerId: string; teamId?: string; repositoryId?: string },
) {
  const scope = await repositoryScope(subject, ownerId)
  const repositories = await (scope?.store ?? firestoreRepositories(adminFirestore())).list(
    ownerId,
    subject,
    teamId,
    repositoryId,
  )
  if (!scope && !repositories.length) return { status: 'forbidden' } as const
  return {
    status: 'ok',
    canCreate: scope?.canCreate ?? false,
    repositories,
  } as const
}

/** The RPC expected subject is a session check, not a source of authority. */
export function listRepositoriesForActor(
  actor: Principal,
  input: { ownerId: string; subject?: string; teamId?: string; repositoryId?: string },
) {
  if (input.subject !== undefined && actor.subject !== input.subject)
    return Promise.resolve({ status: 'forbidden' } as const)
  return listRepositories(actor, input)
}
