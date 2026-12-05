import { queryOptions } from '@tanstack/react-query'
import { readRepositoryList } from '../adapters/in/list-repositories.functions'
import { repositoryKeys } from './query-keys'

export type RepositoryDirectoryEntry = {
  id: string
  name: string
  archived?: true
  visibility?: { visible: boolean; version: number }
}
type Operation =
  | { action: 'create'; name: string }
  | { action: 'rename'; id: string; name: string }
  | { action: 'delete' | 'archive' | 'unarchive'; id: string }

export async function writeRepository(ownerId: string, subject: string, operation: Operation) {
  const creating = operation.action === 'create'
  const organizationId = ownerId === subject ? undefined : ownerId
  const response = await fetch(creating ? '/api/repository' : '/api/repository/manage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(
      creating ? { ownerId, name: operation.name } : { organizationId, ...operation },
    ),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`.trim())
}

export function repositoryListOptions(subject: string, ownerId: string) {
  return queryOptions({
    queryKey: repositoryKeys.list(subject, ownerId),
    queryFn: async ({ signal }): Promise<{ repositories: RepositoryDirectoryEntry[]; canCreate: boolean } | null> => {
      const result = await readRepositoryList({ data: { subject, ownerId }, signal })
      return result.status === 'ok' ? result : null
    },
  })
}
