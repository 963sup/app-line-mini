/** @publicServerContract */
import { evaluateIssueAchievement } from '../../../contexts/engagement/contracts/recognition-application.api.ts'
import {
  joinInvitedMembership,
  mentionedTeamMembers,
  readOwnershipFacts,
  readOwnershipFactsById,
  slugTarget,
  teamMentionKeys,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import type { AccountOwnershipFacts } from '../../../contexts/governance/contracts/organization-public.api.ts'
import type { PublicProfileSummary } from '../../../contexts/engagement/contracts/social-public.api.ts'
import type { RepositoryRole } from '../../../contexts/governance/contracts/iam-public.api.ts'
import {
  accountUserExists,
  firestoreOwnership,
  ownershipInScope,
  publishAccountAccessChange,
} from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { searchPublicProfiles } from '../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts'
import { awardIssueBadgeOnce } from '../../../contexts/engagement/adapters/outbound/persistence/recognition/firestore/recognition-achievement.server.ts'
import type { IssueClosed } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resourceRefKey } from '../../../core/resource/resource-ref.core.ts'
import { namespaceEntry } from '../../../core/resource/resource-namespace.core.ts'
import { firestoreAddresses } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-addresses.server.ts'
import { firestoreSlugs } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-slug.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

export { accountUserExists, publishAccountAccessChange }
export { matchesResourceOwnerSnapshot } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
export { readPublicProfileLabels as accountPublicProfileLabels } from '../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts'

export async function readAccountOwnership(
  ownerId: string,
  scope?: TransactionScope,
): Promise<AccountOwnershipFacts | undefined> {
  const ownership = scope ? ownershipInScope(scope) : firestoreOwnership(adminFirestore())
  return readOwnershipFacts(ownerId, ownership.readEffective)
}

export function readAccountsOwnership(scope: TransactionScope, ids: ReadonlyArray<string>) {
  return readOwnershipFactsById(ids, ownershipInScope(scope).readMany)
}

export async function readAccountMemberships(
  subject: string,
): Promise<Array<{ id: string; name: string }>> {
  return firestoreOwnership(adminFirestore()).membershipSummaries(subject)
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

export function searchPublicProfileSummaries(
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

export async function teamRecipients(
  scope: TransactionScope,
  ownerId: string,
  subject: string,
  body: string,
) {
  if (!ownerId.startsWith('organization:')) return []
  const source = ownershipInScope(scope)
  const org = await source.read(ownerId)
  if (org?.kind !== 'Organization' || org.id !== ownerId) return []
  const owner = { kind: 'Organization' as const, id: ownerId }
  const username = (await firestoreAddresses(scope).accounts(subject, [owner])).get(
    resourceRefKey(owner),
  )?.name
  const enterprise =
    org.enterpriseId && org.linkedTeams?.length ? await source.read(org.enterpriseId) : undefined
  const ids = new Set<string>()
  const store = firestoreSlugs(scope)
  for (const key of teamMentionKeys(body, username)) {
    const remote = key.startsWith('ent:')
    const root = remote ? enterprise : org
    if (!root || root.id !== (remote ? org.enterpriseId : ownerId)) continue
    const namespace = { owner: { kind: root.kind, id: root.id }, collection: 'Team' as const }
    const entry = namespaceEntry(namespace, remote ? key.slice(4) : key)
    if (!entry) continue
    const binding = await store.binding(entry.key)
    if (!binding) continue
    const id = root.id + '/' + binding.id
    const team = root.teams?.find((t) => t.id === id && t.ownerAccountId === root.id)
    if (!team || team.incarnation !== binding.generation) continue
    if ((await store.current(slugTarget(namespace, binding).id))?.name === entry.name) ids.add(id)
  }
  return mentionedTeamMembers(org, enterprise, subject, ids)
}
