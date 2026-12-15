import type { Principal } from '../../../../core/identity/principal.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import {
  accessSlug,
  readUsername,
  resolveUsername,
} from '../../../../contexts/account/contracts/application.ts'
import { usernameTarget, isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import type { SlugInput } from '../../../../contexts/account/contracts/operations/slugs/slugs.input.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
  firestoreTransaction,
} from '../../../../infrastructure/index.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/account/firestore/username.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/account/firestore/slug.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readAccountOwnership } from '../collaboration.server.ts'
import {
  mayManageOwners,
  canReadPublicProfile,
  isAccountMember,
  canEnterTeam,
} from '../../iam/account-access.server.ts'

export async function slugsForActor(
  { subject }: Principal,
  input: SlugInput,
  db = adminFirestore(),
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  async function attempt(scope: TransactionScope) {
    const missing = { status: 'not-found' } as const
    const names = firestoreUsernames(scope)
    const managed =
      input.action !== 'resolve' &&
      usernameTarget({
        id: input.ownerId,
        kind: isOrganizationId(input.ownerId) ? 'Organization' : 'User',
      })
    const result =
      input.action === 'resolve'
        ? await resolveUsername(
            subject,
            input.username,
            names,
            canReadPublicProfile,
            isAccountMember,
          )
        : managed
          ? await readUsername(subject, managed, names, mayManageOwners)
          : missing
    if (result.status === 'unassigned') return result
    if (!('target' in result)) return missing
    const { target: owner, username } = result
    const store = firestoreSlugs(scope)
    if (input.collection === 'Repository') {
      return accessSlug(input, { owner, collection: 'Repository' }, username, store, async (id) => {
        const access = await firestoreRepositories(db).permission(
          firestoreTransaction(scope).transaction,
          id,
          subject,
        )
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
        const facts = await readAccountOwnership(owner.id, scope)
        const team = facts?.teams?.find(
          (t) => t.ownerAccountId === owner.id && t.id === owner.id + '/' + id,
        )
        if (!facts || !team || !canEnterTeam(subject, facts.members, facts.members, team.members))
          return
        return team.incarnation ?? team.id
      },
    )
  }
  return input.action === 'change'
    ? firestoreUnitOfWork(db).run(attempt)
    : readFirestoreSnapshot(db, attempt)
}
