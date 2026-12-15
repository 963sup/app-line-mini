const pageSize = 20

/** Browse published repository summaries in stable source order. */
export async function browseResources(
  after: string | undefined,
  publicRepositories: (
    after: string | undefined,
    limit: number,
  ) => Promise<Array<{ id: string; ownerId: string; name: string }>>,
) {
  const page = await publicRepositories(after, pageSize + 1)
  const repositories = page.slice(0, pageSize).map(({ id, ownerId, name }) => ({
    kind: 'repository' as const,
    id,
    ownerId,
    title: name,
  }))
  return {
    status: 'ok',
    repositories,
    nextCursor: page.length > pageSize ? repositories.at(-1)!.id : null,
  } as const
}
