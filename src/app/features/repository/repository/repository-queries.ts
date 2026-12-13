import { queryOptions } from '@tanstack/react-query'
import { readRepositoryList } from '../../../../routes/functions/repository/repository/list-repositories.functions'
import { repositoryKeys } from '../query-keys'

export type RepositoryDirectoryEntry = {
  id: string
  name: string
  description?: string
  governanceVersion?: number
  address?: string
  addressCenter?: string
  addressRadiusMeters?: number
  collaborationRole?: import('../../../../contexts/iam/contracts/client').RepositoryRole
  summaryOnly?: true
  archived?: true
  visibility?: { visible: boolean; version: number }
}
type Operation =
  | { action: 'create'; name: string; requestId: string }
  | { action: 'rename'; id: string; name: string; expectedVersion: number }
  | { action: 'set-description'; id: string; description: string | null; expectedVersion: number }
  | {
      action: 'set-address'
      id: string
      expectedVersion: number
      address: string | null
      addressCenter: string | null
      addressRadiusMeters: number | null
    }
  | { action: 'delete' | 'archive' | 'unarchive'; id: string; expectedVersion: number }

export async function writeRepository(ownerId: string, subject: string, operation: Operation) {
  const creating = operation.action === 'create'
  const organizationId = ownerId === subject ? undefined : ownerId
  const response = await fetch(creating ? '/api/repository' : '/api/repository/manage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(
      creating
        ? { ownerId, name: operation.name, requestId: operation.requestId }
        : { organizationId, ...operation },
    ),
  })
  if (!response.ok) throw response
  if (creating) {
    const result: { repository: RepositoryDirectoryEntry } = await response.json()
    return result.repository
  }
}

export function repositoryListOptions(
  subject: string,
  ownerId: string,
  teamId?: string,
  repositoryId?: string,
) {
  return queryOptions({
    queryKey: repositoryId
      ? [...repositoryKeys.list(subject, ownerId), { repositoryId, teamId }]
      : teamId
        ? [...repositoryKeys.list(subject, ownerId), teamId]
        : repositoryKeys.list(subject, ownerId),
    queryFn: async ({
      signal,
    }): Promise<{ repositories: RepositoryDirectoryEntry[]; canCreate: boolean }> => {
      const result = await readRepositoryList({
        data: { subject, ownerId, teamId, repositoryId },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
