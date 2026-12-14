import { type Principal } from '../../account/principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { createRepositoryForActor } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { isAccountId } from '../../../../contexts/account/contracts/index.ts'

async function repositoryScope(subject: string, ownerId: string) {
  const access = await readResourceOwnerAccess(subject, ownerId)
  if (!access) return
  return {
    store: firestoreRepositories(adminFirestore()),
    canCreate: access.canManage,
  }
}

export async function createRepository(
  { subject }: Principal,
  { ownerId, name, requestId }: { ownerId: string; name: string; requestId?: string },
) {
  if (!isAccountId(ownerId)) return { status: 'invalid' } as const
  const store = firestoreRepositories(adminFirestore())
  return createRepositoryForActor(
    subject,
    { ownerId, name, requestId },
    {
      owner: async (actor, id) => {
        const access = await readResourceOwnerAccess(actor, id)
        if (!access?.canManage) return
        return {
          owner: { id, kind: id === actor ? 'User' : 'Organization' },
          version: access.ownerVersion ?? undefined,
        }
      },
      create: (creation, actor, version, intent) => store.create(creation, actor, version, intent),
    },
    { id: crypto.randomUUID(), at: Date.now() },
  )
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
