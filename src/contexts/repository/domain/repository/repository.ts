export type RepositoryOwner = Readonly<{ id: string; kind: 'User' | 'Organization' }>

export type Repository = Readonly<{
  id: string
  name: string
  address?: string
  owner: RepositoryOwner
}>

export function repositoryAddress(value: unknown): string | null {
  if (value === null) return null
  if (typeof value !== 'string') throw new Error('地址須為文字或 null')
  const address = value.trim()
  if (!address || address.length > 512) throw new Error('地址須為 1 至 512 個字元')
  return address
}

export function repositoryName(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 512) return undefined
  return value.trim() || undefined
}

export function createRepository(id: string, name: string, owner: RepositoryOwner): Repository {
  if (owner.kind !== 'User' && owner.kind !== 'Organization') {
    throw new Error('A repository owner must be a User or an Organization')
  }
  const normalized = repositoryName(name)
  if (!id.trim() || !normalized || !owner.id.trim()) {
    throw new Error('Repository ID, name and owner ID are required')
  }
  return { id, name: normalized, owner: { ...owner } }
}
