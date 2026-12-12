import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { PointsInput } from '../../../contexts/points/contracts/operations/points/points.contract.ts'
import {
  createPointsProgram,
  changePoints,
  readPoints,
  changePointsAuthorization,
  isActiveAuthorization,
} from '../../../contexts/points/contracts/application.ts'
import { mayManageOwners, isAccountMember } from '../../../contexts/iam/contracts/application.ts'
import {
  accountUserExists,
  readAccountOwnership,
  readAccountMembershipsInScope,
} from '../account/collaboration.server.ts'
import { affiliatedOrganizations } from '../account/enterprise-organizations.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  firestorePoints,
  listPointWallets,
} from '../../../infrastructure/persistence/points/firestore/points.server.ts'

/** Resolve current source membership and affiliation in the same transaction as each ledger operation. */
export async function pointsForActor(
  { subject }: Principal,
  input: PointsInput,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  const now = Date.now()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      if (!(await accountUserExists(scope, subject))) return { status: 'forbidden' } as const
      if (input.action === 'list') {
        const memberships = await readAccountMembershipsInScope(scope, subject)
        const wallets = await listPointWallets(db, tx, subject)
        const enterpriseIds = new Set<string>()
        for (const member of memberships) {
          if (member.id.startsWith('enterprise:')) enterpriseIds.add(member.id)
          if (member.id.startsWith('organization:') && member.enterpriseId)
            enterpriseIds.add(member.enterpriseId)
        }
        for (const wallet of wallets)
          if (wallet.enterpriseId) enterpriseIds.add(wallet.enterpriseId)
        const legacyOrganizationIds = wallets.flatMap((wallet) =>
          wallet.organizationId && memberships.some(({ id }) => id === wallet.organizationId)
            ? [wallet.organizationId]
            : [],
        )
        return {
          status: 'ok',
          enterpriseIds: [...enterpriseIds].sort(),
          legacyOrganizationIds: [...new Set(legacyOrganizationIds)].sort(),
        } as const
      }
      const legacy = !input.enterpriseId
      const issuerId = input.enterpriseId ?? input.organizationId
      if (!issuerId || issuerId === subject || (legacy && input.action !== 'read'))
        return { status: 'forbidden' } as const
      const userId =
        input.action === 'create' || input.action === 'authorize' ? subject : input.userId
      if (userId !== subject && !(await accountUserExists(scope, userId)))
        return { status: 'forbidden' } as const
      const issuer = await readAccountOwnership(issuerId, scope)
      const store = firestorePoints(db, tx, issuerId)
      if (legacy) {
        const member = isAccountMember(subject, issuer)
        const canReadHistory = !!issuer && mayManageOwners(subject, issuer)
        const result = await readPoints(
          userId,
          {
            actorId: subject,
            issuerId,
            legacy: true,
            member,
            targetMember: isAccountMember(userId, issuer),
            canManage: false,
            canGrant: false,
            canReadHistory,
          },
          store,
          input.action === 'read' ? input.beforeVersion : undefined,
        )
        return result.status === 'ok'
          ? {
              ...result,
              legacy: true,
              members: canReadHistory ? [...issuer!.members] : [],
              organizations: [],
              delegation: null,
            }
          : result
      }
      const canManage = !!issuer && mayManageOwners(subject, issuer)
      const sourceOrganizationId = input.organizationId
      const organization = sourceOrganizationId
        ? await readAccountOwnership(sourceOrganizationId, scope)
        : undefined
      if (sourceOrganizationId && (!issuer || organization?.enterpriseId !== issuerId))
        return { status: 'forbidden' } as const
      const affiliationVersion = organization?.enterpriseAffiliationVersion ?? 0
      const delegation = sourceOrganizationId
        ? await store.readAuthorization(sourceOrganizationId)
        : undefined
      const delegated = !!organization && isActiveAuthorization(delegation, affiliationVersion)
      const canGrant = delegated && !!organization && mayManageOwners(subject, organization)
      // Direct membership or current affiliation can qualify a holder. An explicit source additionally limits writes to that roster.
      const qualified = async (uid: string) =>
        !!issuer &&
        (isAccountMember(uid, issuer) ||
          (await readAccountMembershipsInScope(scope, uid)).some(
            (member) => member.id.startsWith('organization:') && member.enterpriseId === issuerId,
          ))
      const targetMember =
        input.action === 'read'
          ? userId === subject || canManage
            ? await qualified(userId)
            : isAccountMember(userId, organization)
          : sourceOrganizationId
            ? isAccountMember(userId, organization)
            : await qualified(userId)
      const access = {
        actorId: subject,
        issuerId,
        sourceOrganizationId,
        affiliationVersion,
        legacy: false,
        member: await qualified(subject),
        targetMember,
        canManage,
        canGrant,
        canReadHistory: false,
      }
      if (input.action === 'create') return createPointsProgram(input.name, access, store, now)
      if (input.action === 'authorize')
        return changePointsAuthorization(input.enabled, input.expectedVersion, access, store, now)
      if (input.action === 'read') {
        const result = await readPoints(userId, access, store, input.beforeVersion)
        if (result.status !== 'ok') return result
        const organizations = canManage
          ? await affiliatedOrganizations(scope, issuerId)
          : (await readAccountMembershipsInScope(scope, subject))
              .filter((member) => member.enterpriseId === issuerId)
              .map(({ id }) => id)
        return {
          ...result,
          legacy: false,
          members:
            canManage || canGrant ? [...(organization?.members ?? issuer?.members ?? [])] : [],
          organizations,
          delegation:
            sourceOrganizationId &&
            (canManage || canGrant || isAccountMember(subject, organization))
              ? { enabled: delegated, version: delegation?.version ?? 0 }
              : null,
        }
      }
      return changePoints(userId, input, access, store, now)
    }),
  )
}
