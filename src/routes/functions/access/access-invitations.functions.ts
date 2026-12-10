import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../infrastructure/http/middleware/server-function-middleware'
import { resourceFields } from '../../../core/resource/input'
import { isOwnerAccountId } from '../../../contexts/account/contracts/client'
import { isRepositoryRole } from '../../../contexts/iam/contracts/client'
import type { InvitationCommand, InvitationQuery } from '../../../contexts/iam/contracts/client'
function field(value: unknown, key: string) {
  const text = resourceFields(value, [key])[key]
  if (text.includes('/') || text === '.' || text === '..') throw Error('無效的識別碼')
  return text
}
function target(value: unknown) {
  const ownerId = field(value, 'ownerId')
  if (value && typeof value === 'object' && 'repositoryId' in value)
    return { ownerId, repositoryId: field(value, 'repositoryId') }
  if (!isOwnerAccountId(ownerId)) throw Error('無效的帳戶')
  return { ownerId }
}
function attempt(value: unknown, key: string) {
  const id = field(value, key)
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('無效的邀請版本')
  return id
}
export const listInvitations = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: InvitationQuery): InvitationQuery => {
    if (input.view === 'inbox') return { view: 'inbox' }
    if (input.view === 'governance') return { view: 'governance', target: target(input.target) }
    throw Error('無效的清單')
  })
  .handler(async ({ data }) => {
    const { readInvitations } =
      await import('../../../bootstrap/operations/access/access-invitations.server')
    return readInvitations(getRequest(), data)
  })
export const manageInvitation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: InvitationCommand): InvitationCommand => {
    if (
      input.action === 'create-link' ||
      input.action === 'preview-link' ||
      input.action === 'redeem-link'
    ) {
      const token = field(input, 'token')
      if (!/^[a-f0-9]{64}$/.test(token)) throw Error('無效的邀請連結')
      if (input.action !== 'create-link') return { action: input.action, token }
      return {
        action: 'create-link',
        token,
        attempt: attempt(input, 'attempt'),
        target: {
          ownerId: field(input.target, 'ownerId'),
          repositoryId: field(input.target, 'repositoryId'),
        },
      }
    }
    const revision = attempt(input, 'attempt')
    if (input.action === 'send' && input.role !== undefined && !isRepositoryRole(input.role))
      throw Error('無效邀請角色')
    if (input.action === 'send')
      return {
        action: 'send',
        target: target(input.target),
        uid: field(input, 'uid'),
        ...(input.role && { role: input.role }),
        attempt: revision,
        ...(input.previous && { previous: attempt(input, 'previous') }),
      }
    if (input.action === 'revoke' || input.action === 'accept') {
      const id = field(input, 'id')
      if (!/^[0-9a-f]{64}$/.test(id)) throw Error('無效的邀請')
      return { action: input.action, id, attempt: revision }
    }
    throw Error('無效的操作')
  })
  .handler(async ({ data }) => {
    const { writeInvitation } =
      await import('../../../bootstrap/operations/access/access-invitations.server')
    return writeInvitation(getRequest(), data)
  })
