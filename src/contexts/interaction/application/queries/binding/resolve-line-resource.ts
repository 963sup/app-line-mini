import type { ResourceScope } from '../../../../../core/resource/scope.ts'
import {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
} from '../../../../account/contracts/index.ts'
import { capabilitiesFor } from '../../../domain/capability/capabilities.ts'

/** 在呼叫者提供的同一交易視圖判定群組可管理範圍；個人身分不能替代組織管理權。 */
export async function resolveLineResource(
  resource: ResourceScope,
  subject: string,
  sources: {
    userExists(id: string): Promise<boolean>
    account(id: string): Promise<
      | {
          manageable: boolean
          teams?: { id: string; ownerAccountId: string; incarnation?: string }[]
        }
      | undefined
    >
    repository(
      id: string,
    ): Promise<
      | { ownerId: string; archived: boolean; incarnation: string; issueDelivery: boolean }
      | undefined
    >
  },
) {
  const { kind, id } = resource
  const allowed = capabilitiesFor(kind)
  if (kind === 'User') {
    if (id !== subject) return { status: 'forbidden' } as const
    if (!(await sources.userExists(id))) return { status: 'not-found' } as const
    return { status: 'ok', target: { ownerId: id, allowed } } as const
  }
  if (kind === 'Repository') {
    if (!/^[a-z0-9_-]{1,128}$/i.test(id)) return { status: 'invalid' } as const
    const repository = await sources.repository(id)
    if (!repository) return { status: 'not-found' } as const
    const { ownerId, archived } = repository
    if (isOrganizationId(ownerId)) {
      const facts = await sources.account(ownerId)
      if (!facts || !facts.manageable) return { status: 'forbidden' } as const
    } else if (ownerId !== subject) return { status: 'forbidden' } as const
    return {
      status: 'ok',
      target: {
        ownerId,
        archived,
        incarnation: repository.incarnation,
        allowed: allowed.filter(
          (id) =>
            isOrganizationId(ownerId) &&
            (id === 'issue-closed' ? repository.issueDelivery : !archived),
        ),
      },
    } as const
  }
  const ownerId = kind === 'Team' ? id.split('/')[0] : id
  if (
    !isOwnerAccountId(ownerId) ||
    (kind === 'Team' && !isTeamId(id)) ||
    (kind === 'Organization' && !isOrganizationId(id)) ||
    (kind === 'Enterprise' && !id.startsWith('enterprise:'))
  )
    return { status: 'invalid' } as const
  const account = await sources.account(ownerId)
  if (!account) return { status: 'not-found' } as const
  if (!account.manageable) return { status: 'forbidden' } as const
  const team =
    kind === 'Team'
      ? account.teams?.find((entry) => entry.id === id && entry.ownerAccountId === ownerId)
      : undefined
  if (kind === 'Team' && !team) return { status: 'not-found' } as const
  return { status: 'ok', target: { ownerId, incarnation: team?.incarnation, allowed } } as const
}
