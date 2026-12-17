type Sources = {
  projects: (
    ownerId: string,
    subject: string,
    page: { after?: string; limit: number },
  ) => Promise<Array<{ id: string; title: string; number: number }>>
}
/** Scan one authorized owner page. The consumer advances between owners. */
export async function* scanProjects(
  subject: string,
  { owner, after, limit }: { owner: string; after?: string; limit: number },
  sources: Sources,
) {
  const projects = await sources.projects(owner, subject, { after, limit: limit + 1 })
  const rows = projects.slice(0, limit).map(({ id, title, number }) => ({
    kind: 'project' as const,
    id,
    title,
    number,
    ownerId: owner,
  }))
  yield { rows, cursor: { after: rows.at(-1)?.id }, contentReads: 0, more: projects.length > limit }
}
