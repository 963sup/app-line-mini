import type { RepositoryRole } from '../../../../contexts/iam/contracts/client'
import { queryOptions } from '@tanstack/react-query'
import { readRepositoryList } from '../../../../routes/functions/repository/repository/list-repositories.functions'
import { repositoryKeys } from '../query-keys'

export type RepositoryDirectoryEntry = {
  id: string
  name: string
  description?: string
  viewGeneration?: string
  governanceVersion?: number
  address?: string
  addressCenter?: string
  addressRadiusMeters?: number
  collaborationRole?: RepositoryRole
  summaryOnly?: true
  archived?: true
  visibility?: { visible: boolean; version: number }
}
export type RepositoryEdit =
  | { action: 'rename'; name: string }
  | { action: 'set-description'; description: string | null }
  | {
      action: 'set-address'
      address: string | null
      addressCenter: string | null
      addressRadiusMeters: number | null
    }

type Operation =
  | { action: 'create'; name: string; requestId: string }
  | ((RepositoryEdit | { action: 'delete' | 'archive' | 'unarchive' }) & {
      id: string
      expectedVersion: number
    })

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
    }): Promise<{ repositories: Array<RepositoryDirectoryEntry>; canCreate: boolean }> => {
      const result = await readRepositoryList({
        data: { subject, ownerId, teamId, repositoryId },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
