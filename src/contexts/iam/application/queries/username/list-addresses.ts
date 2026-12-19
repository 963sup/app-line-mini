import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { resourceRefKey } from '../../../../../core/resource/ref.ts'
import type { AccountOwnershipFacts } from '../../../contracts/index.ts'
import { usernameTarget } from '../../../domain/username/username.ts'
import { isOrganizationId } from '../../../domain/ownership/governed-account.ts'
import { canEnterTeam } from '../../../domain/relationship/access-directory.ts'
import { canReadPublicProfile } from '../../../domain/relationship/access-account.ts'
import { isAccountMember } from '../../../domain/relationship/membership.ts'
import { addressBatchLimit, slugTarget } from '../../../domain/username/address.ts'
import type { AddressTarget, ChildScope, PublicAddress } from '../../../domain/username/address.ts'
import type { UsernameTarget } from '../../../domain/username/username.ts'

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
      ) => Promise<ReadonlyMap<string, { name: string; members: Array<string> }>>
      children: (targets: Array<Child>) => Promise<ReadonlyMap<string, string>>
    }
    readableMany: (
      ids: ReadonlyArray<string>,
      subject: string,
    ) => Promise<ReadonlyMap<string, { ownerId: string; ownerGeneration?: number }>>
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
    const visible = owners.map((o) => {
      if (!o) return
      const account = names.get(resourceRefKey(o))
      if (
        account &&
        (o.kind === 'User' ? canReadPublicProfile(subject) : isAccountMember(subject, account))
      )
        return { owner: o, username: account.name }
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
    const teams = new Map<string, string>()
    for (const [ownerId, facts] of accounts)
      for (const team of facts.teams ?? []) {
        if (
          team.ownerAccountId === ownerId &&
          canEnterTeam(subject, facts.members, facts.members, team.members)
        )
          teams.set(team.id, team.incarnation ?? team.id)
      }
    const children = input.targets.map((t, i): Child | undefined => {
      const owner = visible[i]?.owner
      if (!owner) return
      const { id } = t
      if (t.kind === 'Repository') {
        const repo = repos.get(id)
        if (repo?.ownerId === owner.id)
          return {
            scope: { owner, collection: 'Repository' },
            id,
            generation: String(repo.ownerGeneration ?? 0),
          }
      }
      if (t.kind === 'Team' && owner.kind === 'Organization') {
        const generation = teams.get(owner.id + '/' + id)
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
      if (!('ownerId' in t)) return { username, slug: null }
      const child = children[i]
      const slug = child && slugs.get(slugTarget(child.scope, child).id)
      return slug ? { username, slug } : null
    })
    return { status: 'ok', addresses } as const
  })
}
