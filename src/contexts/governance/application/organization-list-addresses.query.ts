import { repositoryPathName } from '../../../core/resource/resource-location.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { resourceRefKey } from '../../../core/resource/resource-ref.core.ts'
import type { AccountOwnershipFacts } from '../contracts/organization-public.api.ts'
import { usernameTarget } from '../domain/organization-account-addressing.aggregate.ts'
import { isOrganizationId } from '../domain/organization-account-governed-account.entity.ts'
import {
  canResolveUsername,
  teamAddressGeneration,
} from '../domain/organization-username-address-access.policy.ts'
import { addressBatchLimit, slugTarget } from '../domain/organization-username-address.vo.ts'
import type {
  AddressTarget,
  ChildScope,
  PublicAddress,
} from '../domain/organization-username-address.vo.ts'
import type { UsernameTarget } from '../domain/organization-account-addressing.aggregate.ts'

type Child = { scope: ChildScope; id: string; generation: string }

/** A name is only a navigation hint. Reauthorize each live source before returning either segment. */
export async function listAddresses(
  subject: string,
  input: { subject: string; targets: Array<AddressTarget> },
  snapshot: UnitOfWork['run'],
  sources: (scope: TransactionScope) => {
    store: {
      accounts: (
        subject: string,
        owners: Array<UsernameTarget>,
      ) => Promise<
        ReadonlyMap<string, { name: string; displayName?: string; members: Array<string> }>
      >
      children: (targets: Array<Child>) => Promise<ReadonlyMap<string, string>>
    }
    readableMany: (
      ids: ReadonlyArray<string>,
      subject: string,
    ) => Promise<ReadonlyMap<string, { ownerId: string; ownerGeneration: number; name?: string }>>
    readAccounts: (
      ids: ReadonlyArray<string>,
    ) => Promise<ReadonlyMap<string, AccountOwnershipFacts>>
  },
) {
  if (
    subject !== input.subject ||
    !input.targets.length ||
    input.targets.length > addressBatchLimit ||
    !usernameTarget({ kind: 'User', id: subject })
  )
    return { status: 'forbidden' } as const
  return snapshot(async (scope) => {
    const { store, readableMany, readAccounts } = sources(scope)
    const owners = input.targets.map((t) => {
      if (!('ownerId' in t)) return usernameTarget(t)
      if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(t.id)) return
      return usernameTarget({
        kind: isOrganizationId(t.ownerId) ? 'Organization' : 'User',
        id: t.ownerId,
      })
    })
    const names = await store.accounts(
      subject,
      owners.filter((o) => !!o),
    )
    const visible = owners.map((o, index) => {
      if (!o) return
      const account = names.get(resourceRefKey(o))
      if (
        account &&
        (input.targets[index].kind === 'Repository' || canResolveUsername(subject, o, account))
      )
        return { owner: o, username: account.name, displayName: account.displayName }
    })
    const ids = new Set<string>(),
      orgs = new Set<string>()
    input.targets.forEach((t, i) => {
      if (!visible[i]) return
      if (t.kind === 'Repository') ids.add(t.id)
      if (t.kind === 'Team' && isOrganizationId(t.ownerId)) orgs.add(t.ownerId)
    })
    const [repos, accounts] = await Promise.all([
      readableMany([...ids], subject),
      readAccounts([...orgs]),
    ])
    const canonical = new Map<number, string>()
    const children = input.targets.map((t, i): Child | undefined => {
      const owner = visible[i]?.owner
      if (!owner) return
      const { id } = t
      if (t.kind === 'Repository') {
        const repo = repos.get(id)
        if (repo?.ownerId === owner.id && repo.name && repositoryPathName(repo.name)) {
          canonical.set(i, repo.name)
          return
        }
        if (repo?.ownerId === owner.id)
          return {
            scope: { owner, collection: 'Repository' },
            id,
            generation: String(repo.ownerGeneration),
          }
      }
      if (t.kind === 'Team' && owner.kind === 'Organization') {
        const generation = teamAddressGeneration(
          subject,
          owner.id,
          id,
          accounts.get(owner.id),
          'resolve',
        )
        if (generation)
          return {
            scope: { owner: { kind: 'Organization', id: owner.id }, collection: 'Team' },
            id,
            generation,
          }
      }
    })
    const slugs = await store.children(children.filter((c) => !!c))
    const addresses = input.targets.map((t, i): PublicAddress | null => {
      const username = visible[i]?.username
      if (!username) return null
      if (!('ownerId' in t)) {
        const displayName = visible[i]?.displayName
        return t.kind === 'User' && displayName
          ? { username, slug: null, displayName }
          : { username, slug: null }
      }
      const name = canonical.get(i)
      if (name) return { username, slug: name }
      const child = children[i]
      const slug = child && slugs.get(slugTarget(child.scope, child).id)
      return slug ? { username, slug } : null
    })
    return { status: 'ok', addresses } as const
  })
}
