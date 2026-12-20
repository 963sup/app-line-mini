import type { RepositoryDirectoryEntry } from './repository-directory.view'

export type RepositoryEdit =
  | { action: 'rename'; name: string }
  | { action: 'set-description'; description: string | null }
  | {
      action: 'set-address'
      address: string | null
      addressCenter: string | null
      addressRadiusMeters: number | null
      additionalSites?: RepositoryDirectoryEntry['additionalSites']
    }

type Operation =
  | { action: 'create'; name: string; requestId: string }
  | ((RepositoryEdit | { action: 'delete' | 'archive' | 'unarchive' }) & {
      id: string
      expectedVersion: number
    })

/**
 * Submit one creation or versioned management command. Only creation returns a directory entry.
 * The calling interaction owns refresh and recovery after an unconfirmed response.
 */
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
