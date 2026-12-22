import { createOrganizationRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-create-organization-repository.contract'
import { run as addresses } from '../../../../../contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions'
import { repositoryApiRoot } from '../sources/repository-api-root.model'
import { deleteRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-delete-repository.contract'
import { manageRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-manage-repository.contract'
import { createRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-create-repository.contract'
import {
  postJson,
  requestOk,
} from '../../../../../infrastructure/http/request/http-json-client.browser'
import type { RepositoryDirectoryEntry } from './repository-directory-query.model'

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
  if (operation.action === 'create') {
    let path: string = createRepositoryContract.http.path
    if (ownerId !== subject) {
      const names = await addresses({
        data: { subject, targets: [{ kind: 'Organization', id: ownerId }] },
      })
      const org = names.status === 'ok' && names.addresses[0]?.username
      if (!org) throw Error('Organization has no public login')
      path = createOrganizationRepositoryContract.http.path.replace('$org', encodeURIComponent(org))
    }
    const response = await postJson(path, {
      name: operation.name,
      requestId: operation.requestId,
    })
    const result: { repository: RepositoryDirectoryEntry } = await response.json()
    return result.repository
  }
  const { id, action, ...fields } = operation
  const body =
    action === 'archive' || action === 'unarchive'
      ? { ...fields, archived: action === 'archive' }
      : fields
  await requestOk(await repositoryApiRoot(subject, ownerId, id), {
    method:
      action === 'delete'
        ? deleteRepositoryContract.http.method
        : manageRepositoryContract.http.method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    redirect: 'error',
  })
}
