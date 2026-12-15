import type { Principal } from '../../../../core/identity/principal.ts'
import { resourceRefKey } from '../../../../core/resource/ref.ts'
import {
  addressBatchLimit,
  slugTarget,
} from '../../../../contexts/account/contracts/application.ts'
import type {
  AddressTarget,
  ChildScope,
  PublicAddress,
} from '../../../../contexts/account/contracts/application.ts'
import { isOrganizationId, usernameTarget } from '../../../../contexts/account/contracts/index.ts'
import {
  adminFirestore,
  firestoreTransaction,
  readFirestoreSnapshot,
} from '../../../../infrastructure/index.server.ts'
import { firestoreAddresses } from '../../../../infrastructure/persistence/account/firestore/addresses.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readAccountsOwnership } from '../collaboration.server.ts'
import {
  canEnterTeam,
  canReadPublicProfile,
  isAccountMember,
} from '../../iam/account-access.server.ts'

/** A name is only a navigation hint. Reauthorize each live source before returning either segment. */
export async function listAddressesForActor(
  { subject }: Principal,
  input: { subject: string; targets: Array<AddressTarget> },
  db = adminFirestore(),
) {
  if (
    subject !== input.subject ||
    !input.targets.length ||
    input.targets.length > addressBatchLimit ||
    !usernameTarget({ kind: 'User', id: subject })
  )
    return { status: 'forbidden' } as const
  return readFirestoreSnapshot(db, async (scope) => {
    const store = firestoreAddresses(scope)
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
      firestoreRepositories(db).readableMany(
        [...ids],
        subject,
        firestoreTransaction(scope).transaction,
      ),
      readAccountsOwnership(scope, [...orgs]),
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
    const children = input.targets.map(
      (t, i): { scope: ChildScope; id: string; generation: string } | undefined => {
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
      },
    )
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
