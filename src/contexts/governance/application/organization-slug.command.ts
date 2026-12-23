import { repositoryPathName } from '../../../core/resource/resource-location.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { AccountOwnershipFacts } from '../contracts/organization-public.api.ts'
import {
  decideName,
  namespaceEntry,
  resolveName,
  usernameTarget,
} from '../domain/organization-account-addressing.aggregate.ts'
import {
  isEnterpriseId,
  isOrganizationId,
} from '../domain/organization-account-governed-account.entity.ts'
import { isAccountMember } from '../domain/organization-membership.aggregate.ts'
import { mayManageOwners } from '../domain/organization-ownership.policy.ts'
import type { UsernameReader } from '../ports/outbound/organization-username-store.out-port.ts'
import { boundUsername, readUsername, resolveUsername } from './organization-read-username.query.ts'
import { teamAddressGeneration } from '../domain/organization-username-address-access.policy.ts'
import { slugTarget } from '../domain/organization-username-address.vo.ts'
import type { Namespace } from '../domain/organization-account-addressing.aggregate.ts'
import type { Binding, SlugStore } from '../ports/outbound/organization-slug-store.out-port.ts'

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
  repositoryName?: (id: string) => Promise<string | undefined>
  byName?: (
    ownerId: string,
    key: string,
  ) => Promise<{ id: string; ownerId: string; name: string; generation: string } | undefined>
  names: UsernameReader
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
        facts?.id !== id ||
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
      async (id) =>
        teamAddressGeneration(subject, ownerId, id, await readAccount(ownerId), input.action),
    )
  }
  const managed =
    input.action !== 'resolve' &&
    usernameTarget({
      id: input.ownerId,
      kind: isOrganizationId(input.ownerId) ? 'Organization' : 'User',
    })
  // A resource grant can outlive organization membership. Never disclose the binding
  // before checking the current repository and its owner generation in this snapshot.
  async function repositoryOwner(login: string) {
    if (!(await names.account({ kind: 'User', id: subject }))) return missing
    const owner = await boundUsername(login, names)
    return owner ? { ...owner, status: 'bound' as const } : missing
  }
  const result =
    input.action === 'resolve'
      ? input.collection === 'Repository'
        ? await repositoryOwner(input.username)
        : await resolveUsername(subject, input.username, names)
      : managed
        ? await readUsername(subject, managed, names)
        : missing
  if (result.status === 'unassigned') return result
  if (result.status !== 'current' && result.status !== 'redirect' && result.status !== 'bound')
    return missing
  const { target: owner, username } = result
  if (input.collection === 'Repository') {
    if (input.action !== 'resolve' && sources.repositoryName) {
      const access = await permission(input.id, subject)
      if (!access?.owner || access.archived || access.ownerId !== owner.id) return missing
      const name = await sources.repositoryName(input.id)
      if (name && repositoryPathName(name)) {
        if (input.action === 'change') return { status: 'conflict' } as const
        return {
          status: 'ok',
          ownerId: owner.id,
          id: input.id,
          generation: String(access.ownerGeneration),
          username,
          slug: name,
          version: 0,
        } as const
      }
    }
    if (input.action === 'resolve' && sources.byName) {
      const key = repositoryPathName(input.slug)
      if (!key) return missing
      const repo = await sources.byName(owner.id, key)
      if (repo) {
        const access = await permission(repo.id, subject)
        if (
          !access?.canRead ||
          access.ownerId !== repo.ownerId ||
          String(access.ownerGeneration) !== repo.generation ||
          !repositoryPathName(repo.name)
        )
          return missing
        let canonical = username
        if (owner.id !== repo.ownerId) {
          const target = {
            kind: isOrganizationId(repo.ownerId) ? ('Organization' as const) : ('User' as const),
            id: repo.ownerId,
          }
          const current = (await names.account(target))?.current.name
          if (!current) return missing
          const dest = await boundUsername(current, names)
          if (!dest || dest.target.id !== repo.ownerId) return missing
          canonical = dest.username
        }
        return {
          status: 'ok',
          ownerId: repo.ownerId,
          id: repo.id,
          generation: repo.generation,
          slug: repo.name,
          username: canonical,
          version: 0,
        } as const
      }
    }
    const fallback = await accessSlug(
      input,
      { owner, collection: 'Repository' },
      username,
      store,
      async (id) => {
        const access = await permission(id, subject)
        if (
          !access?.canRead ||
          access.ownerId !== owner.id ||
          isOrganizationId(access.ownerId) !== (owner.kind === 'Organization')
        )
          return
        if (input.action !== 'resolve' && (!access.owner || access.archived)) return
        return String(access.ownerGeneration)
      },
    )
    if (fallback.status === 'ok' && input.action === 'resolve' && sources.repositoryName) {
      const name = await sources.repositoryName(fallback.id)
      if (name && repositoryPathName(name)) return { ...fallback, slug: name }
    }
    return fallback
  }
  if (owner.kind !== 'Organization') return missing
  return accessSlug(
    input,
    { owner: { kind: 'Organization', id: owner.id }, collection: 'Team' },
    username,
    store,
    async (id) =>
      teamAddressGeneration(subject, owner.id, id, await readAccount(owner.id), input.action),
  )
}
