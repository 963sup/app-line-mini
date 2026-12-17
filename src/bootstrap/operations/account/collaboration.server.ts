/** @publicServerContract */
import {
  evaluateIssueAchievement,
  joinInvitedMembership,
} from '../../../contexts/account/contracts/application.ts'
import type { RepositoryRole } from '../../../contexts/iam/contracts/index.ts'
import { firestoreOwnership } from '../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { markAccountAccessChange } from '../../../infrastructure/persistence/account/firestore/mark-account-access-change.server.ts'
import {
  readPublicProfileLabels,
  searchPublicProfiles,
} from '../../../infrastructure/persistence/account/firestore/follow.server.ts'
import { awardIssueBadgeOnce } from '../../../infrastructure/persistence/account/firestore/achievement.server.ts'
import type { IssueClosed } from '../../../contexts/repository/contracts/index.ts'
import type {
  AccountOwnershipFacts,
  PublicProfileSummary,
} from '../../../contexts/account/contracts/index.ts'
import { adminFirestore, firestoreTransaction } from '../../../infrastructure/index.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export async function readAccountOwnership(
  ownerId: string,
  scope?: TransactionScope,
): Promise<AccountOwnershipFacts | undefined> {
  const handles = scope && firestoreTransaction(scope)
  const db = handles?.db ?? adminFirestore()
  const facts = await firestoreOwnership(db).readEffective(ownerId, handles?.transaction)
  if (!facts) return undefined
  return ownershipFacts(facts)
}

export async function readAccountsOwnership(scope: TransactionScope, ids: ReadonlyArray<string>) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await firestoreOwnership(db).readMany(ids, transaction)
  return new Map(rows.map(({ id, facts }) => [id, ownershipFacts(facts)]))
}

function ownershipFacts(facts: AccountOwnershipFacts) {
  const {
    id: accountId,
    enterpriseId,
    enterpriseAffiliationVersion,
    version,
    members,
    directOwners,
    repositoryBasePermission,
    teams,
  } = facts
  return {
    id: accountId,
    ...(enterpriseId && {
      enterpriseId,
      enterpriseAffiliationVersion: enterpriseAffiliationVersion ?? 0,
    }),
    version,
    members,
    directOwners,
    repositoryBasePermission,
    teams: teams?.map(
      ({ id, name, ownerAccountId, members: itemMembers, incarnation, parentTeamId }) => ({
        id,
        name,
        ownerAccountId,
        members: itemMembers,
        incarnation,
        parentTeamId,
      }),
    ),
  }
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
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreOwnership(db).saveWith(transaction, ownerId, version, {
    repositoryBasePermission: value,
  })
}

export async function matchesResourceOwnerSnapshot(
  scope: TransactionScope,
  ownerId: string,
  version?: number,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  const ownership = firestoreOwnership(db)
  if (version === undefined) return ownership.userExists(transaction, ownerId)
  return (await ownership.read(ownerId, transaction))?.version === version
}

export function accountUserExists(scope: TransactionScope, userId: string): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreOwnership(db).userExists(transaction, userId)
}

export function publishAccountAccessChange(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  markAccountAccessChange(db, transaction, ownerId)
}

export function accountPublicProfileLabels(scope: TransactionScope, ids: ReadonlyArray<string>) {
  const { db, transaction } = firestoreTransaction(scope)
  return readPublicProfileLabels(db, transaction, ids)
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
  const { db, transaction } = firestoreTransaction(scope)
  await evaluateIssueAchievement(
    event,
    (uid) => accountUserExists(scope, uid),
    (uid, badge, earnedAt) => awardIssueBadgeOnce(db, transaction, uid, badge, earnedAt),
  )
}

export async function joinInvitedAccount(
  scope: TransactionScope,
  accountId: string,
  uid: string,
  version: number,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ownership = firestoreOwnership(db)
  return joinInvitedMembership(accountId, uid, version, {
    read: (id) => ownership.read(id, transaction),
    save: (id, expected, members) => ownership.saveWith(transaction, id, expected, { members }),
    publishAccessChange: (id) => publishAccountAccessChange(scope, id),
  })
}

/** Provide current membership and affiliation candidates in the same source transaction. */
export function readAccountMembershipsInScope(scope: TransactionScope, subject: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreOwnership(db).memberships(subject, transaction)
}
