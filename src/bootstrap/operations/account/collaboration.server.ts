/** @publicServerContract */
import {
  accountOwnershipFacts,
  evaluateIssueAchievement,
  joinInvitedMembership,
} from '../../../contexts/iam/contracts/application.ts'
import type {
  AccountOwnershipFacts,
  PublicProfileSummary,
  RepositoryRole,
} from '../../../contexts/iam/contracts/index.ts'
import {
  accountUserExists,
  firestoreOwnership,
  ownershipInScope,
  publishAccountAccessChange,
} from '../../../infrastructure/persistence/iam/firestore/ownership.server.ts'
import { searchPublicProfiles } from '../../../infrastructure/persistence/iam/firestore/follow.server.ts'
import { awardIssueBadgeOnce } from '../../../infrastructure/persistence/iam/firestore/achievement.server.ts'
import type { IssueClosed } from '../../../contexts/repository/contracts/index.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export { accountUserExists, publishAccountAccessChange }
export { matchesResourceOwnerSnapshot } from '../../../infrastructure/persistence/iam/firestore/ownership.server.ts'
export { readPublicProfileLabels as accountPublicProfileLabels } from '../../../infrastructure/persistence/iam/firestore/follow.server.ts'

export async function readAccountOwnership(
  ownerId: string,
  scope?: TransactionScope,
): Promise<AccountOwnershipFacts | undefined> {
  const ownership = scope ? ownershipInScope(scope) : firestoreOwnership(adminFirestore())
  const facts = await ownership.readEffective(ownerId)
  if (!facts) return undefined
  return accountOwnershipFacts(facts)
}

export async function readAccountsOwnership(scope: TransactionScope, ids: ReadonlyArray<string>) {
  const rows = await ownershipInScope(scope).readMany(ids)
  return new Map(rows.map(({ id, facts }) => [id, accountOwnershipFacts(facts)]))
}

export async function readAccountMemberships(
  subject: string,
): Promise<Array<{ id: string; name: string }>> {
  return (await firestoreOwnership(adminFirestore()).memberships(subject)).map(({ id, name }) => ({
    id,
    name,
  }))
}

export function setRepositoryBasePermission(
  scope: TransactionScope,
  ownerId: string,
  version: number,
  value: 'none' | RepositoryRole,
): Promise<boolean> {
  return ownershipInScope(scope).save(ownerId, version, {
    repositoryBasePermission: value,
  })
}

export function findPublicProfiles(
  subject: string,
  term: string,
  picker = false,
): Promise<Array<PublicProfileSummary>> {
  return searchPublicProfiles(adminFirestore(), subject, term, picker)
}

export async function applyIssueAchievement(
  scope: TransactionScope,
  event: IssueClosed,
): Promise<void> {
  await evaluateIssueAchievement(
    event,
    (uid) => accountUserExists(scope, uid),
    (uid, badge, earnedAt) => awardIssueBadgeOnce(scope, uid, badge, earnedAt),
  )
}

export async function joinInvitedAccount(
  scope: TransactionScope,
  accountId: string,
  uid: string,
  version: number,
) {
  const ownership = ownershipInScope(scope)
  return joinInvitedMembership(accountId, uid, version, {
    read: ownership.read,
    save: (id, expected, members) => ownership.save(id, expected, { members }),
    publishAccessChange: (id) => publishAccountAccessChange(scope, id),
  })
}

/** Provide current membership and affiliation candidates in the same source transaction. */
export function readAccountMembershipsInScope(scope: TransactionScope, subject: string) {
  return ownershipInScope(scope).memberships(subject)
}
