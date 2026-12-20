import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { isResourceField } from '../../../core/resource/resource-input.core.ts'
import { repositoryName } from '../domain/repository-definition.factory.ts'
import type { addressSettings } from '../domain/repository-location-address.vo.ts'
import type {
  RepositoryManagement,
  ResolveWriteOwner,
} from '../ports/outbound/repository-manage-repository.out-port.ts'
import { updateRepositoryMetadata } from './repository-update-repository-metadata.command.ts'

type Management = {
  target: { id: string; organizationId?: string; expectedVersion?: number }
} & (
  | { action: 'delete' | 'archive' | 'unarchive' }
  | { action: 'rename'; name: string }
  | { action: 'set-description'; description: string | null }
  | ({ action: 'set-address' } & ReturnType<typeof addressSettings>)
)

/** Lifecycle changes require Owner authority. Descriptive edits use the actual repository's Maintain role. */
export async function manageRepository(
  subject: string,
  command: Management,
  ports: {
    isOrganizationId: (value: unknown) => boolean
    resolveOwner: ResolveWriteOwner
    store: () => RepositoryManagement
  },
) {
  const { id, organizationId, expectedVersion } = command.target
  if (command.action === 'set-address' || command.action === 'set-description') {
    const store = ports.store()
    return updateRepositoryMetadata(
      organizationId ?? subject,
      await store.actorAccess(id, subject),
      (owner, version) =>
        command.action === 'set-address'
          ? store.setAddress(
              owner,
              id,
              command.address,
              version,
              subject,
              command.addressRadiusMeters,
              command.addressCenter,
              expectedVersion,
              command.additionalSites,
            )
          : store.setDescription(owner, id, command.description, version, subject, expectedVersion),
    )
  }
  if (
    !isResourceField(id) ||
    (organizationId !== undefined && !ports.isOrganizationId(organizationId))
  )
    return { status: 'invalid' } as const
  const rename = command.action === 'rename' ? repositoryName(command.name) : undefined
  if (command.action === 'rename' && !rename) return { status: 'invalid' } as const
  const owner = await ports.resolveOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' } as const
  const store = ports.store()
  let changed: boolean
  switch (command.action) {
    case 'rename':
      changed = await store.rename(owner.id, id, rename!, owner.version, expectedVersion)
      break
    case 'delete':
      changed = await store.remove(owner.id, id, owner.version, expectedVersion)
      break
    case 'archive':
    case 'unarchive':
      changed = await store.setArchived(
        owner.id,
        id,
        command.action === 'archive',
        owner.version,
        expectedVersion,
      )
      break
    default:
      return { status: 'invalid' } as const
  }
  return changed ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

type RetainsRepository = (scope: TransactionScope, id: string) => Promise<boolean>
type PrepareRemoval = (scope: TransactionScope, id: string) => Promise<() => void>

/** Preserve evidence and stage all cross-source removals before the first write of this attempt. */
export async function prepareRepositoryRemoval(
  scope: TransactionScope,
  id: string,
  ports: {
    hasRepositoryFiles: RetainsRepository
    hasRepositoryAnnouncements: RetainsRepository
    repositoryHasFinancialFacts: RetainsRepository
    prepareRepositorySubscriptionRemoval: PrepareRemoval
    prepareProjectRepositoryUnlink: PrepareRemoval
  },
) {
  if (await ports.hasRepositoryFiles(scope, id)) return
  if (await ports.hasRepositoryAnnouncements(scope, id)) return
  if (await ports.repositoryHasFinancialFacts(scope, id)) return
  const clearSubscriptions = await ports.prepareRepositorySubscriptionRemoval(scope, id)
  const unlink = await ports.prepareProjectRepositoryUnlink(scope, id)
  return () => {
    unlink()
    clearSubscriptions()
  }
}
