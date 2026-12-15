import { queryOptions } from '@tanstack/react-query'
import type { RepositoryRole } from '../../../../contexts/iam/contracts/client'
import type { NamedAccessCommand } from '../../../../contexts/repository/contracts/client.ts'
import { repositoryKeys } from '../query-keys'

export type Access = {
  version: number
  effectiveAccess: Array<{
    uid: string
    displayName?: string
    avatarUrl?: string
    role: RepositoryRole
    outsideCollaborator: boolean
    sources: Array<{
      source: 'owner' | 'direct' | 'base' | 'team'
      teamId?: string
      role: RepositoryRole
    }>
  }>
  directRoles: Array<{ uid: string; role: RepositoryRole }>
  alsoHasAccess: Array<string>
  directReaders: Array<string>
  teams: Array<{ id: string; name: string; role: RepositoryRole }>
  basePermission: string | null
}
export async function submitAccess(command: NamedAccessCommand, signal?: AbortSignal) {
  const response = await fetch('/api/repository/manage-access', {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(command),
  })
  if (!response.ok) throw response
  return response.json()
}

export function repositoryAccessOptions(subject: string, ownerId: string, repositoryId: string) {
  return queryOptions({
    queryKey: [...repositoryKeys.access(subject, ownerId), repositoryId],
    queryFn: ({ signal }): Promise<Access> =>
      submitAccess({ action: 'inspect-direct', ownerId, repositoryId }, signal),
  })
}
