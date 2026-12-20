import type { RepositoryManagement } from '../ports/outbound/repository-manage-repository.out-port.ts'

type RepositoryMetadataAccess = Awaited<ReturnType<RepositoryManagement['actorAccess']>>

/** Decide the metadata response from the actor's snapshot. The writer rechecks it at commit. */
export async function updateRepositoryMetadata(
  expectedOwnerId: string,
  access: RepositoryMetadataAccess,
  write: (ownerId: string, version?: number) => Promise<boolean>,
) {
  if (!access || access.ownerId !== expectedOwnerId || !access.maintainRole)
    return { status: 'forbidden' } as const
  if (access.archived) return { status: 'conflict' } as const
  return (await write(access.ownerId, access.ownerVersion ?? undefined))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
