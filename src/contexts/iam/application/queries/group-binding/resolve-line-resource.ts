import { readResourceOwnerAccess } from '../../services/ownership/ownership.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import type { AccountOwnershipFacts } from '../../../contracts/index.ts'
import type { ResourceScope } from '../../../../../core/resource/scope.ts'
import {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
} from '../../../domain/ownership/governed-account.ts'
import { capabilitiesFor } from '../../../domain/group-binding/capabilities.ts'
import type { LineCapability } from '../../../domain/group-binding/capabilities.ts'
import type { ManagedLineResource } from '../../ports/out/group-binding/group-binding-settings.ts'

/** 在呼叫者提供的同一交易視圖判定群組可管理範圍；個人身分不能替代組織管理權。 */
export async function resolveLineResource(
  resource: ResourceScope,
  subject: string,
  sources: {
    project: (
      id: string,
    ) => Promise<{ ownerId: string; incarnation: string; manageable: boolean } | undefined>
    userExists: (id: string) => Promise<boolean>
    account: (id: string) => Promise<
      | {
          manageable: boolean
          teams?: Array<{ id: string; ownerAccountId: string; incarnation?: string }>
        }
      | undefined
    >
    repository: (
      id: string,
    ) => Promise<
      { ownerId: string; archived: boolean; incarnation: string; public: boolean } | undefined
    >
  },
) {
  const { kind, id } = resource
  if ((kind === 'Project' || kind === 'Repository') && !/^[a-z0-9_-]{1,128}$/i.test(id))
    return { status: 'invalid' } as const
  if (kind === 'Project') {
    const project = await sources.project(id)
    if (!project) return { status: 'not-found' } as const
    if (!project.manageable) return { status: 'forbidden' } as const
    return {
      status: 'ok',
      target: { ownerId: project.ownerId, incarnation: project.incarnation },
    } as const
  }
  if (kind === 'User') {
    if (id !== subject) return { status: 'forbidden' } as const
    if (!(await sources.userExists(id))) return { status: 'not-found' } as const
    return { status: 'ok', target: { ownerId: id } } as const
  }
  if (kind === 'Repository') {
    const repository = await sources.repository(id)
    if (!repository) return { status: 'not-found' } as const
    const { ownerId, archived } = repository
    const organizationOwned = isOrganizationId(ownerId)
    if (organizationOwned) {
      const facts = await sources.account(ownerId)
      if (!facts || !facts.manageable) return { status: 'forbidden' } as const
    } else if (ownerId !== subject) return { status: 'forbidden' } as const
    return {
      status: 'ok',
      target: {
        ownerId,
        archived,
        incarnation: repository.incarnation,
        public: repository.public,
        organizationOwned,
      },
    } as const
  }
  // 新種類須明確提供定位與授權，避免落入帳戶的授權規則。
  switch (kind) {
    case 'Team':
    case 'Enterprise':
    case 'Organization':
      break
    default:
      kind satisfies never
      return { status: 'invalid' } as const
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
  return { status: 'ok', target: { ownerId, incarnation: team?.incarnation } } as const
}

export function bindingSettingsTarget(
  kind: ResourceScope['kind'],
  target: Pick<ManagedLineResource, 'ownerId' | 'incarnation'>,
  eligible: Record<LineCapability, boolean>,
): ManagedLineResource {
  return {
    ownerId: target.ownerId,
    incarnation: target.incarnation,
    allowed: capabilitiesFor(kind).filter((id) => eligible[id]),
  }
}

/** Resolve both Project ownership and Account management from current facts in the binding attempt. */
export function resolveLineResourceFromFacts(
  resource: ResourceScope,
  subject: string,
  sources: {
    project: (id: string) => Promise<{ ownerId: string; incarnation: string } | undefined>
    account: (id: string) => Promise<AccountOwnershipFacts | undefined>
    userExists: (id: string) => Promise<boolean>
    repository: Parameters<typeof resolveLineResource>[2]['repository']
  },
) {
  return resolveLineResource(resource, subject, {
    userExists: sources.userExists,
    repository: sources.repository,
    async project(id) {
      const project = await sources.project(id)
      if (!project) return
      const access = await readResourceOwnerAccess(subject, project.ownerId, sources.account)
      return { ...project, manageable: access?.canManage === true }
    },
    async account(id) {
      const facts = await sources.account(id)
      return facts && { manageable: mayManageOwners(subject, facts), teams: facts.teams }
    },
  })
}
