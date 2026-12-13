import {
  repositoryName,
  updateRepositoryMetadata,
} from '../../../../contexts/repository/contracts/application.ts'
import { isResourceField } from '../../../../core/resource/input.ts'
import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { type Principal } from '../../account/principal.server.ts'
import type * as v from 'valibot'
import type { contract } from '../../../../contexts/repository/contracts/operations/repository/manage-repository.contract.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'

type Management = v.InferOutput<typeof contract.input>
type Target = Management['target']

async function changeResource(
  { subject }: Principal,
  { id, organizationId }: Target,
  write: (
    store: ReturnType<typeof firestoreRepositories>,
    ownerId: string,
    id: string,
    version?: number,
  ) => Promise<boolean>,
): Promise<{ status: 'invalid' | 'forbidden' | 'ok' | 'conflict' }> {
  if (!isResourceField(id) || (organizationId !== undefined && !isOrganizationId(organizationId)))
    return { status: 'invalid' }
  const owner = await resolveResourceWriteOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' }
  const changed = await write(firestoreRepositories(adminFirestore()), owner.id, id, owner.version)
  return { status: changed ? 'ok' : 'conflict' }
}

async function updateMetadata(
  actor: Principal,
  command: Extract<Management, { action: 'set-address' | 'set-description' }>,
) {
  const { id, organizationId } = command.target
  const store = firestoreRepositories(adminFirestore())
  return updateRepositoryMetadata(
    organizationId ?? actor.subject,
    await store.actorAccess(id, actor.subject),
    (ownerId, version) =>
      command.action === 'set-address'
        ? store.setAddress(
            ownerId,
            id,
            command.address,
            version,
            actor.subject,
            command.addressRadiusMeters,
            command.addressCenter,
            command.target.expectedVersion,
          )
        : store.setDescription(
            ownerId,
            id,
            command.description,
            version,
            actor.subject,
            command.target.expectedVersion,
          ),
  )
}

/** Dispatches the existing lifecycle and metadata intents without duplicating their policies. */
export function manageRepositoryForActor(actor: Principal, command: Management) {
  const target = command.target
  switch (command.action) {
    case 'delete':
      return changeResource(actor, target, (store, owner, id, version) =>
        store.remove(owner, id, version, target.expectedVersion),
      )
    case 'archive':
    case 'unarchive':
      return changeResource(actor, target, (store, owner, id, version) =>
        store.setArchived(owner, id, command.action === 'archive', version, target.expectedVersion),
      )
    case 'set-description':
    case 'set-address':
      return updateMetadata(actor, command)
    case 'rename': {
      const name = repositoryName(command.name)
      if (!name) return { status: 'invalid' } as const
      return changeResource(actor, target, (store, owner, id, version) =>
        store.rename(owner, id, name, version, target.expectedVersion),
      )
    }
  }
}
