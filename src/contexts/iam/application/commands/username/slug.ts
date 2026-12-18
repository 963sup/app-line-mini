import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { matchesRequiredSubject } from '../../../../../core/authorization/expected-subject.ts'
import type { AccountOwnershipFacts } from '../../../contracts/index.ts'
import { usernameTarget } from '../../../contracts/index.ts'
import { isEnterpriseId, isOrganizationId } from '../../../domain/ownership/governed-account.ts'
import { canEnterTeam } from '../../../domain/relationship/access-team-entry.ts'
import { canReadPublicProfile } from '../../../domain/relationship/access-account.ts'
import { isAccountMember } from '../../../domain/relationship/membership.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import type { UsernameStore } from '../../ports/out/username/username-store.ts'
import { readUsername, resolveUsername } from '../../queries/username/read-username.ts'
import { slugTarget } from '../../../domain/username/address.ts'
import { namespaceEntry, resolveName } from '../../../../../core/resource/namespace.ts'
import type { Namespace } from '../../../../../core/resource/namespace.ts'
import { decideName } from '../../../domain/username/username.ts'
import type { Binding, SlugStore } from '../../ports/out/username/slug-store.ts'

type SlugInput =
  | { action: 'read'; id: string }
  | { action: 'resolve'; slug: string }
  | {
      action: 'change'
      id: string
      slug: string
      generation: string
      subject: string
      requestId: string
      expectedVersion: number
    }

/** Verify both ends of an alias against the live resource in this attempt. */
export async function accessSlug(
  input: SlugInput,
  scope: Exclude<Namespace, 'platform'>,
  username: string,
  store: SlugStore,
  liveGeneration: (id: string) => Promise<string | undefined>,
) {
  const missing = { status: 'not-found' } as const
  const conflict = { status: 'conflict' } as const
  const { owner } = scope
  const targetFor = (binding: Binding) => slugTarget(scope, binding)
  const requested = input.action === 'read' ? undefined : namespaceEntry(scope, input.slug)
  if (input.action !== 'read' && !requested)
    return input.action === 'resolve' ? missing : ({ status: 'invalid' } as const)
  const bindings = new Map<string, ReturnType<typeof targetFor> | null>()
  async function lookup(key: string) {
    const value = await store.binding(key)
    bindings.set(key, value ? targetFor(value) : null)
    return value
  }
  const original = input.action === 'resolve' && requested ? await lookup(requested.key) : null
  const id = input.action === 'resolve' ? original?.id : input.id
  if (!id) return missing
  const generation = await liveGeneration(id)
  if (!generation || (original && original.generation !== generation)) return missing
  if (input.action === 'change' && input.generation !== generation) return conflict
  const target = targetFor({ id, generation })
  const [current, receipt] = await Promise.all([
    store.current(target.id),
    input.action === 'change' ? store.receipt(input.subject, input.requestId) : undefined,
  ])
  const canonical = current && namespaceEntry(scope, current.name)
  const keys = new Set([canonical?.key, requested?.key])
  await Promise.all([...keys].flatMap((key) => (key && !bindings.has(key) ? [lookup(key)] : [])))
  const base = { status: 'ok', ownerId: owner.id, id, generation, username } as const
  if (input.action !== 'change') {
    if (!current) return input.action === 'read' ? { ...base, slug: null, version: 0 } : missing
    const result = resolveName(
      scope,
      input.action === 'read' ? current.name : input.slug,
      { target, name: current.name },
      bindings,
    )
    return result ? { ...base, slug: result.name, version: current.version } : missing
  }
  if (!requested) return { status: 'invalid' } as const
  const intent = { target, name: requested.name, expectedVersion: input.expectedVersion }
  const decision = decideName(
    scope,
    intent,
    current ?? { name: null, version: 0 },
    bindings,
    receipt,
  )
  if (!('version' in decision)) return conflict
  const { version } = decision
  if (decision.status === 'bind') {
    if (bindings.get(requested.key) === null) store.reserve(requested.key, { id, generation })
    store.update(target.id, { name: intent.name, version })
  }
  if (decision.status !== 'replay')
    store.record(input.subject, input.requestId, { ...intent, version })
  return { ...base, slug: intent.name, version }
}

type AccountSlugInput = {
  collection: 'Repository' | 'Team' | 'Enterprise' | 'EnterpriseTeam'
} & (
  | ({ action: 'resolve'; username: string } & SlugInput)
  | ({ ownerId: string } & Exclude<SlugInput, { action: 'resolve' }>)
)

export const enterpriseNames = {
  owner: { kind: 'Platform', id: 'enterprises' },
  collection: 'Enterprise',
} as const

type AccountSlugSources = {
  names: UsernameStore
  store: SlugStore
  readAccount: (ownerId: string) => Promise<AccountOwnershipFacts | undefined>
  permission: (
    id: string,
    subject: string,
  ) => Promise<
    | {
        ownerId: string
        ownerGeneration: number
        canRead: boolean
        owner: boolean
        archived: boolean
      }
    | undefined
  >
}

/** Resolve and inspect in one read-only snapshot. Only a rename may stage bindings and receipts. */
export async function operateAccountSlug(
  subject: string,
  input: AccountSlugInput & { subject: string },
  ports: {
    work: UnitOfWork
    snapshot: UnitOfWork['run']
    sources: (scope: TransactionScope) => AccountSlugSources
  },
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const attempt = (scope: TransactionScope) =>
    accessAccountSlug(subject, input, ports.sources(scope))
  return input.action === 'change' ? ports.work.run(attempt) : ports.snapshot(attempt)
}

/** Reauthorize each segment against its owner and current resource generation in one attempt. */
export async function accessAccountSlug(
  subject: string,
  input: AccountSlugInput,
  sources: AccountSlugSources,
) {
  const missing = { status: 'not-found' } as const
  const { names, store, readAccount, permission } = sources
  if (input.collection === 'Enterprise' || input.collection === 'EnterpriseTeam') {
    const lookup = async (uuid: string) => {
      const id = 'enterprise:' + uuid
      const facts = await readAccount(id)
      if (
        !facts ||
        !(input.action === 'resolve'
          ? isAccountMember(subject, facts)
          : mayManageOwners(subject, facts))
      )
        return
      return id
    }
    if (input.action !== 'resolve' && !isEnterpriseId(input.ownerId)) return missing
    if (input.collection === 'Enterprise') {
      if (input.action !== 'resolve' && input.ownerId !== 'enterprise:' + input.id) return missing
      return accessSlug(input, enterpriseNames, 'enterprises', store, lookup)
    }
    const parent = await accessSlug(
      input.action === 'resolve'
        ? { action: 'resolve', slug: input.username }
        : { action: 'read', id: input.ownerId.slice(11) },
      enterpriseNames,
      'enterprises',
      store,
      lookup,
    )
    if (parent.status !== 'ok' || !parent.slug) return missing
    const ownerId = 'enterprise:' + parent.id
    return accessSlug(
      input,
      { owner: { kind: 'Enterprise', id: ownerId }, collection: 'Team' },
      parent.slug,
      store,
      async (id) => {
        const facts = await readAccount(ownerId)
        const team = facts?.teams?.find(
          (t) => t.ownerAccountId === ownerId && t.id === ownerId + '/' + id,
        )
        if (
          !facts ||
          !team ||
          (input.action === 'resolve' &&
            !canEnterTeam(subject, facts.members, facts.members, team.members))
        )
          return
        return team.incarnation ?? team.id
      },
    )
  }
  const managed =
    input.action !== 'resolve' &&
    usernameTarget({
      id: input.ownerId,
      kind: isOrganizationId(input.ownerId) ? 'Organization' : 'User',
    })
  const result =
    input.action === 'resolve'
      ? await resolveUsername(subject, input.username, names, canReadPublicProfile, isAccountMember)
      : managed
        ? await readUsername(subject, managed, names, mayManageOwners)
        : missing
  if (result.status === 'unassigned') return result
  if (!('target' in result)) return missing
  const { target: owner, username } = result
  if (input.collection === 'Repository') {
    return accessSlug(input, { owner, collection: 'Repository' }, username, store, async (id) => {
      const access = await permission(id, subject)
      if (
        !access?.canRead ||
        access.ownerId !== owner.id ||
        isOrganizationId(access.ownerId) !== (owner.kind === 'Organization')
      )
        return
      if (input.action !== 'resolve' && (!access.owner || access.archived)) return
      return String(access.ownerGeneration)
    })
  }
  if (owner.kind !== 'Organization') return missing
  return accessSlug(
    input,
    { owner: { kind: 'Organization', id: owner.id }, collection: 'Team' },
    username,
    store,
    async (id) => {
      const facts = await readAccount(owner.id)
      const team = facts?.teams?.find(
        (t) => t.ownerAccountId === owner.id && t.id === owner.id + '/' + id,
      )
      if (!facts || !team || !canEnterTeam(subject, facts.members, facts.members, team.members))
        return
      return team.incarnation ?? team.id
    },
  )
}
