import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import { canManageAccount } from '../domain/organization-account-governance-access.policy.ts'
import type { OwnershipFacts, OwnershipSnapshot } from '../domain/organization-ownership.policy.ts'
import { governedAccountKind } from '../domain/organization-account-governance-namespace.vo.ts'
import { evaluateResourceOwnerAccess } from '../domain/organization-ownership-access-owner.policy.ts'
import type { AccountOwnershipFacts } from '../contracts/organization-public.api.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { governanceCreationKind } from '../domain/organization-account-governed-account.entity.ts'
import type { GovernedAccount } from '../domain/organization-account-governed-account.entity.ts'
import { canEstablishEnterprise } from '../domain/organization-account-organization.entity.ts'
import {
  admitDirectMember,
  decideRosterChange,
  permitsOwnerAction,
} from '../domain/organization-ownership.policy.ts'
import type {
  OwnershipRecord,
  OwnershipServices,
} from '../ports/outbound/organization-manage-owners.out-port.ts'

import {
  affiliationRows,
  decideAdmission,
} from '../domain/organization-structure-admission.policy.ts'
import type { AdmissionPatch } from '../domain/organization-structure-admission.policy.ts'
import type { Organization } from '../domain/organization-account-organization.entity.ts'

type Guard = { id: string; version: number }
type OwnershipStore = {
  related?: (id: string) => Promise<Array<Organization>>
  saveAdmission?: (
    id: string,
    version: number,
    patch: AdmissionPatch,
    target: Guard,
    source?: Guard,
  ) => Promise<boolean>
  read: (id: string) => Promise<GovernedAccount | undefined>
  matchesCreation: (
    id: string,
    subject: string,
    name?: string,
    organizationId?: string,
  ) => Promise<boolean>
  createEnterprise: (
    id: string,
    subject: string,
    name: string | undefined,
    organizationId: string,
    version: number,
  ) => Promise<boolean>
  create: (id: string, subject: string, name?: string, parent?: Guard) => Promise<boolean>
  save: (
    id: string,
    version: number,
    patch:
      | { name: string }
      | { visible: boolean }
      | { companyProfile: NonNullable<Organization['companyProfile']> },
  ) => Promise<boolean>
  remove: (id: string, version: number) => Promise<boolean>
  replace: (
    id: string,
    version: number,
    facts: OwnershipFacts,
    userToVerify?: string,
  ) => Promise<boolean>
}

export function ownershipServices(
  store: OwnershipStore,
  restrict: ((subject: string, facts: OwnershipFacts) => boolean) | undefined,
  userExists: (id: string) => Promise<boolean>,
): OwnershipServices {
  async function mutate(
    subject: string,
    id: string,
    version: number,
    write: () => Promise<boolean>,
  ) {
    const current = await store.read(id)
    if (!canManageAccount(subject, id, current, restrict)) return { status: 'forbidden' } as const
    if (current.version !== version || !canAdvanceVersion(version) || !(await write()))
      return { status: 'conflict' } as const
    return { status: 'ok', version: version + 1 } as const
  }
  return {
    async admission(subject, input) {
      const org = await store.read(input.accountId)
      const target = await store.read(input.enterpriseId)
      const source = input.operation === 'transfer' ? await store.read(input.sourceId) : undefined
      const decision = decideAdmission(subject, input, org, target, source, restrict)
      if (decision.status !== 'save') return decision
      if (!org || !target || !store.saveAdmission) return { status: 'forbidden' }
      return (await store.saveAdmission(
        org.id,
        org.version,
        decision.patch,
        { id: target.id, version: target.version },
        source && { id: source.id, version: source.version },
      ))
        ? { status: 'ok', version: org.version + 1 }
        : { status: 'conflict' }
    },
    async create(id, subject, name, organizationId, enterpriseId) {
      const kind = governanceCreationKind(id, organizationId)
      if (!kind) return { status: 'invalid' }
      const success = { status: 'ok', version: 1 } as const
      const matchesCreation = () =>
        store.matchesCreation(id, subject, name, organizationId ?? enterpriseId)
      if (enterpriseId) {
        if (kind !== 'Organization' || organizationId) return { status: 'invalid' }
        const parent = await store.read(enterpriseId)
        if (
          parent?.id !== enterpriseId ||
          parent.kind !== 'Enterprise' ||
          !permitsOwnerAction(subject, parent, restrict)
        )
          return { status: 'forbidden' }
        return (await matchesCreation()) ||
          (await store.create(id, subject, name, { id: enterpriseId, version: parent.version })) ||
          (await matchesCreation())
          ? success
          : { status: 'conflict' }
      }
      if (await matchesCreation()) return success
      if (kind === 'Enterprise' && organizationId) {
        const org = await store.read(organizationId)
        if (
          org?.id !== organizationId ||
          org.kind !== 'Organization' ||
          !permitsOwnerAction(subject, org, restrict)
        )
          return { status: 'forbidden' }
        const created =
          canEstablishEnterprise(org) &&
          canAdvanceVersion(org.version) &&
          (await store.createEnterprise(id, subject, name, organizationId, org.version))
        return created || (await matchesCreation()) ? success : { status: 'conflict' }
      }
      return (await store.create(id, subject, name)) || (await matchesCreation())
        ? success
        : { status: 'conflict' }
    },
    async updateProfile(subject, id, version, profile) {
      const current = await store.read(id)
      if (!canManageAccount(subject, id, current, restrict) || current.kind !== 'Organization')
        return { status: 'forbidden' }
      if (
        current.version !== version ||
        !canAdvanceVersion(version) ||
        !(await store.save(id, version, {
          companyProfile: { ...current.companyProfile, ...profile },
        }))
      )
        return { status: 'conflict' }
      return { status: 'ok', version: version + 1 }
    },
    setVisibility: (subject, id, version, visible) =>
      mutate(subject, id, version, () => store.save(id, version, { visible })),
    rename: (subject, id, version, name) =>
      mutate(subject, id, version, () => store.save(id, version, { name })),
    remove: (subject, id, version) => mutate(subject, id, version, () => store.remove(id, version)),
    async inspect(id, subject) {
      const ownership = await store.read(id)
      if (!canManageAccount(subject, id, ownership, restrict)) return { status: 'forbidden' }
      const affiliations = affiliationRows(
        ownership,
        ownership.kind === 'Enterprise' && store.related ? await store.related(id) : [],
        restrict,
      )
      if (
        ownership.kind === 'Enterprise' &&
        store.related &&
        (await store.read(id))?.version !== ownership.version
      )
        return { status: 'forbidden' }
      const { version, name, members, directOwners } = ownership
      return {
        status: 'ok',
        ownership: {
          ...(ownership.kind === 'Organization' &&
            ownership.companyProfile && { companyProfile: ownership.companyProfile }),
          ...(affiliations.length && { affiliations }),
          version,
          name,
          members,
          directOwners,
          visible: ownership.visible === true,
        },
      }
    },
    async change(subject, { accountId: id, expectedVersion: version, action, userId }) {
      const current = await store.read(id)
      if (!canManageAccount(subject, id, current, restrict)) return { status: 'forbidden' }
      if (version !== current.version) return { status: 'conflict' }
      const userToVerify = action === 'add-member' ? userId : undefined
      if (action === 'add-member' && !(await userExists(userId))) return { status: 'invalid' }
      const decision = decideRosterChange(current, action, subject, userId)
      if (decision.status === 'unchanged') return { status: 'ok', version }
      if (decision.status !== 'replace') return { status: decision.status }
      if (!canAdvanceVersion(version)) return { status: 'conflict' }
      return (await store.replace(id, version, decision.next, userToVerify))
        ? { status: 'ok', version: version + 1 }
        : { status: 'conflict' }
    },
  }
}

/**
 * Complete IAM's already-authorized invitation grant within its transaction.
 * The caller binds all ports to that same scope; no membership write occurs on stale versions.
 */
export async function joinInvitedMembership(
  accountId: string,
  uid: string,
  version: number,
  ports: {
    read: (id: string) => Promise<(OwnershipRecord & { id: string }) | undefined>
    save: (id: string, version: number, members: Array<string>) => Promise<boolean>
    publishAccessChange: (uid: string) => void
  },
) {
  const current = await ports.read(accountId)
  if (current?.id !== accountId || current.version !== version) return false
  if (current.members.includes(uid)) return true
  if (!canAdvanceVersion(version)) return false
  const next = admitDirectMember(current, uid)
  if (!next) return false
  const saved = await ports.save(accountId, version, next.members)
  if (saved) ports.publishAccessChange(uid)
  return saved
}

/** Expose only effective roster facts and the affiliation generation, never the writable account. */
function accountOwnershipFacts(
  facts: GovernedAccount & Pick<AccountOwnershipFacts, 'repositoryLinks'>,
): AccountOwnershipFacts {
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
    ...(facts.repositoryLinks && { repositoryLinks: facts.repositoryLinks }),
    teams: teams?.map(
      ({ id, name, ownerAccountId, members: itemMembers, incarnation, parentTeamId, visible }) => ({
        id,
        name,
        ownerAccountId,
        members: itemMembers,
        incarnation,
        parentTeamId,
        ...(visible === true && { visible: true }),
      }),
    ),
  }
}

type ReadOwnerFacts = (id: string) => Promise<OwnershipSnapshot | undefined>

/** Resolve current owner access without reading a roster for personal resources. */
export async function readResourceOwnerAccess(
  subject: string,
  ownerId: string,
  readFacts: ReadOwnerFacts,
) {
  const facts =
    ownerId !== subject && governedAccountKind(ownerId) === 'Organization'
      ? await readFacts(ownerId)
      : undefined
  return evaluateResourceOwnerAccess(subject, ownerId, facts)
}

/** Carries the observed Account version into the source command's transaction. */
export async function resolveResourceWriteOwner(
  subject: string,
  organizationId: string | undefined,
  readFacts: ReadOwnerFacts,
) {
  if (organizationId === undefined) return { id: subject }
  const access = await readResourceOwnerAccess(subject, organizationId, readFacts)
  return access?.canManage && access.ownerVersion !== null
    ? { id: access.ownerId, version: access.ownerVersion }
    : undefined
}

/** Authorize the existing owner-bound container visibility operations. The source retains its writer and commit guard. */
export async function commitOwnerVisibility<T extends { subject: string; ownerId: string }>(
  subject: string,
  input: T,
  resolve: (subject: string, organizationId?: string) => Promise<{ version?: number } | undefined>,
  write: (change: T, ownerVersion: number | null) => Promise<boolean>,
) {
  const owner = await resolve(subject, input.ownerId === subject ? undefined : input.ownerId)
  return commitAuthorized(input, subject === input.subject && !!owner, (change) =>
    write(change, owner?.version ?? null),
  )
}

/** Recheck the exact authorized roster version before consulting owned resources. */
export async function stageAccountRemoval(
  version: number,
  ports: {
    read: () => Promise<Pick<GovernedAccount, 'version' | 'members'> | undefined>
    hasChildren: () => Promise<boolean>
    hasOwnedRepositories: () => Promise<boolean>
    hasOwnedProjects: () => Promise<boolean>
    remove: (members: ReadonlyArray<string>) => void
  },
) {
  const current = await ports.read()
  if (
    !current ||
    current.version !== version ||
    (await ports.hasChildren()) ||
    (await ports.hasOwnedRepositories()) ||
    (await ports.hasOwnedProjects())
  )
    return false
  ports.remove(current.members)
  return true
}

export async function readOwnershipFacts(
  ownerId: string,
  read: (id: string) => Promise<GovernedAccount | undefined>,
) {
  const facts = await read(ownerId)
  return facts?.id === ownerId ? accountOwnershipFacts(facts) : undefined
}

export async function readOwnershipFactsById(
  ids: ReadonlyArray<string>,
  read: (ids: ReadonlyArray<string>) => Promise<Array<{ id: string; facts: GovernedAccount }>>,
) {
  const rows = await read(ids)
  const requested = new Set(ids)
  return new Map(
    rows
      .filter(({ id, facts }) => requested.has(id) && facts.id === id)
      .map(({ id, facts }) => [id, accountOwnershipFacts(facts)]),
  )
}
