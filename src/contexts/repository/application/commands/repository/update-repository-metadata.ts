type RepositoryMetadataAccess = {
  ownerId: string
  maintainRole: boolean
  archived: boolean
  ownerVersion: number | null
}

/** Decide the metadata response from the actor's snapshot. The writer rechecks it at commit. */
export async function updateRepositoryMetadata(
  expectedOwnerId: string,
  access: RepositoryMetadataAccess | undefined,
  write: (ownerId: string, version?: number) => Promise<boolean>,
) {
  if (!access || access.ownerId !== expectedOwnerId || !access.maintainRole)
    return { status: 'forbidden' } as const
  if (access.archived) return { status: 'conflict' } as const
  return (await write(access.ownerId, access.ownerVersion ?? undefined))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
