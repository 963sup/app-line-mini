import type { RepositoryFeatures } from '../domain/repository-definition.factory.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { isResourceField } from '../../../core/resource/resource-input.core.ts'
import { repositoryName, validHomepage } from '../domain/repository-definition.factory.ts'
import type { addressSettings } from '../domain/repository-location-address.vo.ts'
import type {
  RepositoryManagement,
  ResolveWriteOwner,
} from '../ports/outbound/repository-manage-repository.out-port.ts'
import { updateRepositoryMetadata } from './repository-update-repository-metadata.command.ts'

type Management = {
  target: { id: string; organizationId?: string; expectedVersion?: number }
} & (
  | { action: 'delete' }
  | { action: 'archive' | 'unarchive'; homepage?: string | null; description?: string | null }
  | {
      action: 'rename'
      name: string
      homepage?: string | null
      description?: string | null
      archived?: boolean
    }
  | {
      action: 'update-settings'
      features?: RepositoryFeatures
      homepage?: string | null
      description?: string | null
    }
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
  if ('homepage' in command && command.homepage != null && !validHomepage(command.homepage))
    return { status: 'invalid' } as const
  if (
    command.action === 'update-settings' &&
    !command.features &&
    command.homepage === undefined &&
    command.description === undefined
  )
    return { status: 'invalid' } as const
  if (
    command.action === 'set-address' ||
    (command.action === 'update-settings' && !command.features)
  ) {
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
          : store.updateSettings(
              owner,
              id,
              { description: command.description, homepage: command.homepage },
              subject,
              version,
              expectedVersion,
            ),
    )
  }
  if (
    (command.action === 'update-settings' && expectedVersion === undefined) ||
    !isResourceField(id) ||
    (organizationId !== undefined && !ports.isOrganizationId(organizationId))
  )
    return { status: 'invalid' } as const
  const rename = command.action === 'rename' ? repositoryName(command.name) : undefined
  if (command.action === 'rename' && !rename) return { status: 'invalid' } as const
  const owner = await ports.resolveOwner(subject, organizationId)
  if (!owner) return { status: 'forbidden' } as const
  const store = ports.store()
  const changed =
    command.action === 'delete'
      ? await store.remove(owner.id, id, owner.version, expectedVersion)
      : await store.updateSettings(
          owner.id,
          id,
          {
            name: rename,
            description: command.description,
            homepage: command.homepage,
            ...(command.action === 'update-settings'
              ? { features: command.features }
              : {
                  archived:
                    command.action === 'rename' ? command.archived : command.action === 'archive',
                }),
          },
          subject,
          owner.version,
          expectedVersion,
        )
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
