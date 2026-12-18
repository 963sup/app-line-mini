import { evaluateResourceOwnerAccess } from '../../../domain/relationship/access-owner.ts'
import type { AccountOwnershipFacts } from '../../../contracts/index.ts'
import { canAdvanceVersion } from '../../../../../core/resource/version.ts'
import { governanceCreationKind } from '../../../domain/ownership/governed-account.ts'
import type { GovernedAccount } from '../../../domain/ownership/governed-account.ts'
import { canEstablishEnterprise } from '../../../domain/organization/organization.ts'
import { changeOwnership, preservesOwner } from '../../../domain/relationship/ownership.ts'
import type { OwnershipFacts } from '../../../domain/relationship/ownership.ts'
import type { OwnershipRecord, OwnershipServices } from '../../ports/out/ownership/manage-owners.ts'

function sameMembers(left: Array<string>, right: Array<string>) {
  if (left === right) return true
  if (left.length !== right.length) return false
  const ids = new Set(left)
  return right.every((id) => ids.delete(id))
}

type OwnershipStore = {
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
  create: (id: string, subject: string, name?: string) => Promise<boolean>
  save: (
    id: string,
    version: number,
    patch: { name: string } | { visible: boolean },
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
  mayManageOwners: (subject: string, facts: OwnershipFacts) => boolean,
  userExists: (id: string) => Promise<boolean>,
): OwnershipServices {
  async function mutate(
    subject: string,
    id: string,
    version: number,
    write: () => Promise<boolean>,
  ) {
    const current = await store.read(id)
    if (current?.id !== id || !mayManageOwners(subject, current))
      return { status: 'forbidden' } as const
    if (current.version !== version || !canAdvanceVersion(version) || !(await write()))
      return { status: 'conflict' } as const
    return { status: 'ok', version: version + 1 } as const
  }
  return {
    async create(id, subject, name, organizationId) {
      const kind = governanceCreationKind(id, organizationId)
      if (!kind) return { status: 'invalid' }
      const success = { status: 'ok', version: 1 } as const
      const matchesCreation = () => store.matchesCreation(id, subject, name, organizationId)
      if (await matchesCreation()) return success
      if (kind === 'Enterprise' && organizationId) {
        const org = await store.read(organizationId)
        if (
          org?.id !== organizationId ||
          org.kind !== 'Organization' ||
          !mayManageOwners(subject, org)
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
    setVisibility: (subject, id, version, visible) =>
      mutate(subject, id, version, () => store.save(id, version, { visible })),
    rename: (subject, id, version, name) =>
      mutate(subject, id, version, () => store.save(id, version, { name })),
    remove: (subject, id, version) => mutate(subject, id, version, () => store.remove(id, version)),
    async inspect(id, subject) {
      const ownership = await store.read(id)
      if (ownership?.id !== id || !mayManageOwners(subject, ownership))
        return { status: 'forbidden' }
      const { version, name, members, directOwners } = ownership
      return {
        status: 'ok',
        ownership: { version, name, members, directOwners, visible: ownership.visible === true },
      }
    },
    async change(subject, { accountId: id, expectedVersion: version, action, userId }) {
      const current = await store.read(id)
      if (current?.id !== id || !mayManageOwners(subject, current)) return { status: 'forbidden' }
      if (version !== current.version) return { status: 'conflict' }
      const userToVerify = action === 'add-member' ? userId : undefined
      if (action === 'add-member' && !(await userExists(userId))) return { status: 'invalid' }
      const next = changeOwnership(
        { members: current.members, directOwners: current.directOwners },
        action,
        subject,
        userId,
      )
      if (!next) return { status: 'invalid' }
      if (!preservesOwner(next)) return { status: 'last-owner' }
      if (
        sameMembers(current.members, next.members) &&
        sameMembers(current.directOwners, next.directOwners)
      )
        return { status: 'ok', version }
      if (!canAdvanceVersion(version)) return { status: 'conflict' }
      return (await store.replace(id, version, next, userToVerify))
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
  const saved = await ports.save(accountId, version, [...current.members, uid])
  if (saved) ports.publishAccessChange(uid)
  return saved
}

/** Expose only effective roster facts and the affiliation generation, never the writable account. */
export function accountOwnershipFacts(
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

type ReadOwnerFacts = (
  id: string,
) => Promise<Pick<AccountOwnershipFacts, 'id' | 'version' | 'members' | 'directOwners'> | undefined>

/** Resolve current owner access without reading a roster for personal resources. */
export async function readResourceOwnerAccess(
  subject: string,
  ownerId: string,
  readFacts: ReadOwnerFacts,
) {
  const facts =
    ownerId !== subject && ownerId.startsWith('organization:')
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
  if (!organizationId.startsWith('organization:')) return undefined
  const access = await readResourceOwnerAccess(subject, organizationId, readFacts)
  return access?.canManage && access.ownerVersion !== null
    ? { id: access.ownerId, version: access.ownerVersion }
    : undefined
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
