import { permitsWork } from '../domain/channel-group-binding-group-work.policy.ts'
import type { WorkChange } from '../domain/channel-group-binding-group-work.policy.ts'
import { matchesBindingScope } from '../domain/channel-group-binding-resource-group.aggregate.ts'
import type { GroupBinding } from '../domain/channel-group-binding-resource-group.aggregate.ts'
import type {
  GroupListing,
  ManagedLineResource,
} from '../ports/outbound/channel-group-binding-settings.out-port.ts'
import {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
  mayManageOwners,
} from '../../governance/contracts/organization-public.api.ts'
import type { AccountOwnershipFacts } from '../../governance/contracts/organization-public.api.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { capabilitiesFor } from '../domain/channel-group-binding-capabilities.vo.ts'
import type { LineCapability } from '../domain/channel-group-binding-capabilities.vo.ts'

const validWorkId = (id: string) => /^[a-z0-9_-]{1,128}$/i.test(id)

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
  if ((kind === 'Project' || kind === 'Repository') && !validWorkId(id))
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
    canManageProjectOwner: (ownerId: string) => Promise<boolean>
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
      return { ...project, manageable: await sources.canManageProjectOwner(project.ownerId) }
    },
    async account(id) {
      const facts = await sources.account(id)
      return facts && { manageable: mayManageOwners(subject, facts), teams: facts.teams }
    },
  })
}

export type GroupSources = {
  resolve: (resource: ResourceScope, subject: string) => ReturnType<typeof resolveLineResource>
  workAccess: (
    id: string,
    subject: string,
  ) => Promise<
    | (Parameters<typeof permitsWork>[0] & {
        ownerId: string
        ownerGeneration: number
        publicSummary: boolean
      })
    | undefined
  >
}

/** Project work follows management. Repository work asks for the specific action in this attempt. */
export async function workScope(
  sources: GroupSources,
  resource: ResourceScope,
  subject: string,
  change?: WorkChange,
): ReturnType<typeof resolveLineResource> {
  if (resource.kind === 'Project') return sources.resolve(resource, subject)
  if (resource.kind !== 'Repository' || !validWorkId(resource.id)) return { status: 'invalid' }
  const access = await sources.workAccess(resource.id, subject)
  if (!access || !permitsWork(access, change?.step)) return { status: 'forbidden' }
  return {
    status: 'ok',
    target: {
      ownerId: access.ownerId,
      incarnation: String(access.ownerGeneration),
      public: access.publicSummary,
      archived: access.archived,
      organizationOwned: access.ownerId.startsWith('organization:'),
    },
  }
}

export async function listGroupResources(
  subject: string,
  groupId: string,
  work: boolean,
  store: GroupListing,
  sources: GroupSources & {
    project: (id: string) => Promise<{ title: string } | undefined>
    repositorySummary: (id: string, subject: string) => Promise<{ name: string } | undefined>
  },
) {
  const bindings = await store.forGroup(groupId)
  const rows = []
  for (const binding of bindings) {
    const { resource } = binding
    if (resource.kind !== 'Project' && resource.kind !== 'Repository') continue
    const source = work
      ? await workScope(sources, resource, subject)
      : await sources.resolve(resource, subject)
    if (source.status !== 'ok' || !matchesBindingScope(binding, source.target)) continue
    const name =
      resource.kind === 'Project'
        ? (await sources.project(resource.id))?.title
        : (await sources.repositorySummary(resource.id, subject))?.name
    if (name)
      rows.push({
        resource,
        name,
        active: binding.state === 'active' && (await store.isPresent(binding)),
      })
  }
  return { status: 'ok' as const, rows }
}

/** The same source authorization snapshot establishes binding incarnation and check-in/out eligibility. */
export async function authorizeBoundCheckIn<
  TAccess extends { ownerId: string; ownerGeneration: number; archived: boolean },
>(
  binding: Pick<GroupBinding, 'resource' | 'ownerId' | 'incarnation'>,
  checkIn: () => Promise<TAccess | undefined>,
) {
  if (binding.resource.kind !== 'Repository' || !isOrganizationId(binding.ownerId)) return
  const access = await checkIn()
  if (
    !access ||
    access.archived ||
    !matchesBindingScope(binding, {
      ownerId: access.ownerId,
      incarnation: String(access.ownerGeneration),
    })
  )
    return
  return access
}
