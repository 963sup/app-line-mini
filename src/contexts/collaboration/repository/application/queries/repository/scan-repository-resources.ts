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
/** Resume from examined source rows even when filtering excludes the whole batch. */
export async function* scanRepositoryResources(
  input: {
    subject: string
    kind: 'repository' | 'issue' | 'discussion'
    assigned?: boolean
    state?: 'open' | 'closed'
  },
  window: {
    owner: string
    repository?: string
    after?: string
    limit: number
    contentReads: number
  },
  sources: Sources,
) {
  const { subject, kind, assigned, state } = input
  const { owner, repository, after, limit, contentReads } = window
  const directoryLimit = kind === 'repository' ? limit : contentReads
  const directory = await sources.repositories(owner, subject, {
    after: kind === 'repository' ? after : repository,
    inclusive: kind !== 'repository' && after !== undefined,
    limit: directoryLimit + 1,
  })
  if (kind === 'repository') {
    const rows = directory
      .slice(0, limit)
      .map(({ id, name }) => ({ kind, id, title: name, ownerId: owner }))
    yield {
      rows,
      cursor: { after: rows.at(-1)?.id },
      contentReads: 0,
      more: directory.length > limit,
    }
    return
  }
  let available = limit
  for (const [index, { id, name }] of directory.slice(0, directoryLimit).entries()) {
    const source = await sources.content({
      kind,
      subject,
      ownerId: owner,
      repositoryId: id,
      assigned: !!assigned,
      after: repository === id ? after : undefined,
      limit: available + 1,
    })
    const scanned = source.slice(0, available)
    const partial = source.length > available
    const rows = scanned
      .filter((row) => !row.withdrawn && (!state || row.closed === (state === 'closed')))
      .map((row) => ({ ...row, kind, ownerId: owner, repositoryId: id, repositoryName: name }))
    const cursor = partial
      ? { repository: id, after: scanned[scanned.length - 1].id }
      : { repository: id }
    yield { rows, cursor, contentReads: 1, more: partial || index + 1 < directory.length }
    available -= rows.length
    if (partial || !available) return
  }
}
