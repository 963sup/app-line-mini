import { repositoryName } from '../../../../contexts/repository/contracts/application.ts'
import { isResourceField } from '../../../../core/resource/input.ts'
import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { type Principal } from '../../account/principal.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'

type AddressUpdate = {
  address: string | null
  addressRadiusMeters: number | null
  addressCenter: string | null
}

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
  const owner = await resolveResourceWriteOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' }
  const changed = await write(firestoreRepositories(adminFirestore()), owner.id, id, owner.version)
  return { status: changed ? 'ok' : 'conflict' }
}

export async function renameRepository(actor: Principal, input: Target & { name: string }) {
  const normalized = repositoryName(input.name)
  if (!normalized) return { status: 'invalid' }
  return changeResource(actor, input, (store, owner, id, version) =>
    store.rename(owner, id, normalized, version),
  )
}

export function setRepositoryAddress(actor: Principal, input: Target & AddressUpdate) {
  return updateMetadata(actor, input)
}

export function setRepositoryDescription(
  actor: Principal,
  input: Target & { description: string | null },
) {
  return updateMetadata(actor, input)
}

async function updateMetadata(
  actor: Principal,
  input: Target & ({ description: string | null } | AddressUpdate),
) {
  const store = firestoreRepositories(adminFirestore())
  const access = await store.actorAccess(input.id, actor.subject)
  if (!access || access.ownerId !== (input.organizationId ?? actor.subject) || !access.maintainRole)
    return { status: 'forbidden' } as const
  if (access.archived) return { status: 'conflict' } as const
  const version = access.ownerVersion ?? undefined
  const ok =
    'address' in input
      ? await store.setAddress(
          access.ownerId,
          input.id,
          input.address,
          version,
          actor.subject,
          input.addressRadiusMeters,
          input.addressCenter,
        )
      : await store.setDescription(
          access.ownerId,
          input.id,
          input.description,
          version,
          actor.subject,
        )
  return { status: ok ? 'ok' : 'conflict' } as const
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
