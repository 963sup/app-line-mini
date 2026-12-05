export type RepositoryOwner = Readonly<{ id: string; kind: 'User' | 'Organization' }>

export type Repository = Readonly<{
  id: string
  name: string
  owner: RepositoryOwner
}>

export function repositoryName(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 512) return undefined
  return value.trim() || undefined
}

export function createRepository(id: string, name: string, owner: RepositoryOwner): Repository {
  const normalized = repositoryName(name)
  if (!id.trim() || !normalized || !owner.id.trim()) {
    throw new Error('Repository ID, name and owner ID are required')
  }
  return { id, name: normalized, owner: { ...owner } }
}
