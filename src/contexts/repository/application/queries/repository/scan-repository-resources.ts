import type { DirectoryScan, ResourcePageInput } from '../../../../account/contracts/index.ts'

type ContentRow = { id: string; number: number; title: string; closed: boolean; withdrawn?: true }
type Sources = {
  repositories: (
    ownerId: string,
    subject: string,
    page: { after?: string; inclusive?: boolean; limit: number },
  ) => Promise<Array<{ id: string; name: string }>>
  content: (input: {
    kind: 'issue' | 'discussion'
    subject: string
    ownerId: string
    repositoryId: string
    assigned: boolean
    after: string | undefined
    limit: number
  }) => Promise<Array<ContentRow>>
}
export async function scanRepositoryResources(
  input: ResourcePageInput,
  progress: DirectoryScan,
  sources: Sources,
) {
  const { subject, kind, assigned, state } = input
  if (kind === 'project') throw new Error('Unexpected resource kind')
  const { size, items } = progress
  const { owner } = progress.position
  const limit = size - items.length
  const directoryLimit = kind === 'repository' ? limit : progress.remaining
  if (!directoryLimit) return true
  const directory = await sources.repositories(owner, subject, {
    after: kind === 'repository' ? progress.position.after : progress.position.repository,
    inclusive: kind !== 'repository' && progress.position.after !== undefined,
    limit: directoryLimit + 1,
  })
  for (const { id, name } of directory.slice(0, directoryLimit)) {
    if (kind === 'repository') {
      items.push({ kind, id, title: name, ownerId: owner })
      progress.position = { owner, after: id }
    } else {
      const after = progress.position.repository === id ? progress.position.after : undefined
      if (progress.remaining-- <= 0 || items.length === size) return true
      const selectedLimit = size - items.length
      const rows = await sources.content({
        kind,
        subject,
        ownerId: owner,
        repositoryId: id,
        after,
        assigned: !!assigned,
        limit: selectedLimit + 1,
      })
      const scanned = rows.slice(0, selectedLimit)
      items.push(
        ...scanned
          .filter((row) => !row.withdrawn && (!state || row.closed === (state === 'closed')))
          .map((row) => ({
            ...row,
            kind,
            ownerId: owner,
            repositoryId: id,
            repositoryName: name,
          })),
      )
      // Advance over examined source rows even when the filter matches none.
      progress.position =
        rows.length > selectedLimit
          ? { owner, repository: id, after: scanned[scanned.length - 1].id }
          : { owner, repository: id }
      if (rows.length > selectedLimit) return true
    }
  }
  return directory.length > directoryLimit
}
