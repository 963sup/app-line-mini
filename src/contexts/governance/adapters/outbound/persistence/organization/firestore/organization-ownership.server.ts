import { isDeepStrictEqual } from 'node:util'
import { firestoreUsernames } from './organization-username.server.ts'
import { firestoreSlugs, prepareInitialSlug } from './organization-slug.server.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { canAdvanceVersion } from '../../../../../../../core/resource/resource-version.core.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { readSnapshots } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import {
  accessChangeRecipients,
  affiliationChange,
  canEstablishEnterprise,
  changedIds,
  currentOwnerLogin,
  effectiveMembership,
  enterpriseMembershipTeams,
  governanceCreationKind,
  governedAccountKind,
  initialGovernance,
  isEnterpriseRoster,
  membershipDirectory,
  organizationLoginCandidates,
  permitsGovernancePatch,
  preservesOwner,
  retainedApprovals,
  retainedPublicMembers,
  retainedTeams,
  teamAccessChanges,
  validTeamRoster,
} from '../../../../../contracts/organization-persistence.api.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { markAccountAccessChange } from './organization-mark-account-access-change.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  GovernanceState,
  GovernedAccount,
  Organization,
  OwnershipFacts,
  Team,
} from '../../../../../contracts/organization-persistence.api.ts'

/** Physical document shape; the namespace determines the source model. */
type AccountDocument = GovernanceState &
  Pick<
    Organization,
    | 'invitations'
    | 'enterpriseId'
    | 'enterpriseAffiliationVersion'
    | 'linkedTeams'
    | 'teamLinkVersions'
    | 'membersCanCreateTeams'
    | 'repositoryBasePermission'
    | 'companyProfile'
    | 'publicMembers'
  >

type AccountPatch = Partial<Omit<AccountDocument, 'version'>>
type Version = { id: string; version: number }
const intent = (subject: string, name?: string, organizationId?: string) =>
  JSON.stringify([subject, name ?? null, organizationId ?? null])

/** Interpret existing documents without adding another stored discriminator. */
function mapGovernedAccount(id: string, data: AccountDocument): GovernedAccount | undefined {
  const kind = governedAccountKind(id)
  if (!kind) return undefined
  const { version, name, members, directOwners, teams } = data
  if (
    data.linkedTeams?.some((teamId) => {
      const generation = data.teamLinkVersions?.[teamId]
      return (
        !generation || !Number.isSafeInteger(generation) || generation < 1 || generation > version
      )
    })
  )
    return undefined
  const governance = {
    ...(data.visible === true && { visible: true }),
    version,
    members,
    directOwners,
    ...(name !== undefined && { name }),
  }
  if (kind === 'Enterprise') {
    if (teams && !isEnterpriseRoster(id, teams)) return undefined
    return { ...governance, kind, id, ...(teams && { teams }) }
  }
  if (teams && !validTeamRoster(id, teams)) return undefined
  const { enterpriseId, enterpriseAffiliationVersion, linkedTeams, repositoryBasePermission } = data
  return {
    ...governance,
    ...(data.companyProfile && { companyProfile: data.companyProfile }),
    ...(data.invitations && { invitations: data.invitations }),
    ...(teams && { teams }),
    ...(data.membersCanCreateTeams !== undefined && {
      membersCanCreateTeams: data.membersCanCreateTeams,
    }),
    ...(data.publicMembers && { publicMembers: data.publicMembers }),
    kind,
    id,
    ...(enterpriseId !== undefined && { enterpriseId }),
    ...(enterpriseAffiliationVersion !== undefined && { enterpriseAffiliationVersion }),
    ...(data.teamLinkVersions && { teamLinkVersions: data.teamLinkVersions }),
    ...(linkedTeams !== undefined && { linkedTeams }),
    ...(repositoryBasePermission !== undefined && { repositoryBasePermission }),
  }
}

function timestampTeams(current: GovernedAccount, teams: ReadonlyArray<Team>) {
  const now = Date.now()
  const previous = new Map(current.teams?.map((team) => [team.id, team]))
  return teams.map((team) => {
    const prior = previous.get(team.id)
    if (!prior || prior.incarnation !== team.incarnation)
      return { ...team, createdAt: now, updatedAt: now }
    const { createdAt, updatedAt, ...facts } = prior
    const next = { ...team }
    delete next.createdAt
    delete next.updatedAt
    if (isDeepStrictEqual(next, facts)) return prior
    return {
      ...next,
      ...(createdAt !== undefined && { createdAt }),
      updatedAt: Math.max(now, updatedAt ?? 0),
    }
  })
}
function ownershipDocuments(db: Firestore) {
  const accounts = db.collection('accounts')
  const receipts = db.collection('accountCreationReceipts')
  const users = db.collection('users')

  async function read(id: string, transaction?: Transaction) {
    const reference = accounts.doc(id)
    const snapshot = transaction ? await transaction.get(reference) : await reference.get()
    const data = snapshot.data() as AccountDocument | undefined
    return data && mapGovernedAccount(id, data)
  }

  async function readMany(ids: ReadonlyArray<string>, transaction: Transaction) {
    if (!ids.length) return []
    const docs = await transaction.getAll(...ids.map((id) => accounts.doc(id)))
    return docs.flatMap((doc) => {
      const data = doc.data() as AccountDocument | undefined
      const facts = data && mapGovernedAccount(doc.id, data)
      return facts ? [{ id: doc.id, facts }] : []
    })
  }

  async function readEffectiveMany(ids: ReadonlyArray<string>, tx: Transaction) {
    const rows = await readMany(ids, tx)
    const parents = new Set(
      rows.flatMap(({ facts }) =>
        facts.linkedTeams?.length && facts.enterpriseId ? [facts.enterpriseId] : [],
      ),
    )
    if (!parents.size) return rows
    const enterprises = new Map(
      (await readMany([...parents], tx)).map((row) => [row.id, row.facts]),
    )
    return rows.map(({ id, facts }) => ({
      id,
      facts: effectiveMembership(
        facts,
        facts.enterpriseId ? enterprises.get(facts.enterpriseId) : undefined,
      ),
    }))
  }

  /** Resource access reads both sources together. Governance mutations always use read(). */
  function readEffective(id: string, transaction?: Transaction) {
    const load = async (tx: Transaction) => (await readEffectiveMany([id], tx)).at(0)?.facts
    return transaction ? load(transaction) : runFirestoreTransaction(db, load, { readOnly: true })
  }

  // Firestore allows 30 alternatives per array-contains-any query. Links can overlap batches.
  async function linkedOrganizations(tx: Transaction, teamIds: Array<string>) {
    const result = new Map<string, Organization>()
    for (let i = 0; i < teamIds.length; i += 30) {
      const rows = await tx.get(
        accounts.where('linkedTeams', 'array-contains-any', teamIds.slice(i, i + 30)),
      )
      for (const doc of rows.docs) {
        const current = mapGovernedAccount(doc.id, doc.data() as AccountDocument)
        if (current?.kind === 'Organization') result.set(doc.id, current)
      }
    }
    return result.values()
  }

  // Version-only consumers must reject a previously authorized operation after a team edit.
  async function invalidateTeamAccess(
    tx: Transaction,
    current: GovernedAccount,
    teams?: Array<Team>,
  ) {
    if (!teams) return true
    const { changed, affected } = teamAccessChanges(current, teams)
    if (current.kind === 'Enterprise') {
      const linked = [...(await linkedOrganizations(tx, changed))].filter(
        (org) => org.enterpriseId === current.id,
      )
      if (linked.some((org) => !canAdvanceVersion(org.version))) return false
      for (const org of linked) {
        tx.update(accounts.doc(org.id), { version: org.version + 1 })
        markAccountAccessChange(db, tx, org.id)
      }
    }
    for (const uid of affected) markAccountAccessChange(db, tx, uid)
    return true
  }

  function create(
    id: string,
    subject: string,
    name?: string,
    organization?: Version,
    parent?: Version,
  ) {
    if (!governanceCreationKind(id, organization?.id)) return Promise.resolve(false)
    const account = accounts.doc(id)
    const receipt = receipts.doc(id)
    const organizationRef = organization && accounts.doc(organization.id)
    return runFirestoreTransaction(db, async (transaction) => {
      const [existing, recorded, user] = await readSnapshots(transaction, [
        account,
        receipt,
        users.doc(subject),
      ])
      if (existing.exists || recorded.exists || !user.exists) return false
      if (parent) {
        const enterprise = await read(parent.id, transaction)
        if (
          organization ||
          enterprise?.kind !== 'Enterprise' ||
          enterprise.version !== parent.version
        )
          return false
      }
      const username = organization
        ? undefined
        : await withFirestoreTransactionScope(db, transaction, async (scope) => {
            const store = firestoreUsernames(scope)
            for (const login of organizationLoginCandidates(id, name)) {
              if ((await store.binding(login)) === null) {
                store.reserve(login, { kind: 'Organization', id })
                return { name: login, version: 1 }
              }
            }
          })
      if (!organization && !username) return false
      if (parent) markAccountAccessChange(db, transaction, parent.id)
      if (organization && organizationRef) {
        const current = await read(organization.id, transaction)
        if (
          !current ||
          current.kind !== 'Organization' ||
          current.version !== organization.version ||
          !canAdvanceVersion(current.version) ||
          !canEstablishEnterprise(current)
        )
          return false
        const affiliation = { enterpriseId: id, linkedTeams: [] }
        transaction.update(organizationRef, {
          ...affiliation,
          invitations: [],
          invitedEnterprises: [],
          ...affiliationChange(current, affiliation),
          version: current.version + 1,
        })
        markAccountAccessChange(db, transaction, organization.id)
      }
      transaction.create(account, {
        ...(username && { username }),
        ...initialGovernance(subject, name),
        ...(parent && {
          enterpriseId: parent.id,
          enterpriseAffiliationVersion: 1,
          linkedTeams: [],
        }),
      })
      transaction.create(receipt, {
        request: intent(subject, name, organization?.id ?? parent?.id),
      })
      markAccountAccessChange(db, transaction, subject)
      return true
    })
  }

  function save(id: string, version: number, patch: AccountPatch, guard?: Version) {
    return runFirestoreTransaction(db, (transaction) =>
      saveWith(transaction, id, version, patch, guard),
    )
  }

  async function saveWith(
    transaction: Transaction,
    id: string,
    version: number,
    patch: AccountPatch,
    guard?: Version,
  ) {
    const current = await read(id, transaction)
    if (!current || current.version !== version || !canAdvanceVersion(version)) return false
    if (!permitsGovernancePatch(current, patch)) return false
    if (patch.teams && !validTeamRoster(id, patch.teams)) return false
    const source =
      guard?.id ??
      (patch.repositoryBasePermission !== undefined && current.linkedTeams?.length
        ? current.enterpriseId
        : undefined)
    const enterprise = source ? await read(source, transaction) : undefined
    if (guard && enterprise?.version !== guard.version) return false
    const created = patch.teams?.filter(
      (team) => team.ownerAccountId === id && !current.teams?.some((old) => old.id === team.id),
    )
    const newTeam = created?.length === 1 ? created[0] : undefined
    const uuid = newTeam?.id.slice(id.length + 1)
    const initialize =
      newTeam?.incarnation && uuid && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(uuid)
        ? await withFirestoreTransactionScope(db, transaction, (scope) =>
            prepareInitialSlug(
              { owner: { kind: current.kind, id }, collection: 'Team' },
              { id: uuid, generation: newTeam.incarnation },
              newTeam.name,
              firestoreSlugs(scope),
            ),
          )
        : undefined
    if (!(await invalidateTeamAccess(transaction, current, patch.teams))) return false
    initialize?.()
    transaction.update(accounts.doc(id), {
      ...patch,
      ...(patch.teams && { teams: timestampTeams(current, patch.teams) }),
      ...(patch.enterpriseId !== undefined && { invitations: [], invitedEnterprises: [] }),
      ...(patch.invitations && {
        invitedEnterprises: patch.invitations.map((i) => i.enterpriseId),
      }),
      ...affiliationChange(current, patch),
      version: version + 1,
    })
    markAccountAccessChange(db, transaction, id)
    for (const uid of accessChangeRecipients(current, patch, enterprise))
      markAccountAccessChange(db, transaction, uid)
    if (guard) markAccountAccessChange(db, transaction, guard.id)
    return true
  }

  return {
    read,
    readEffective,
    readMany: readEffectiveMany,
    save,
    saveWith,
    create: (id: string, subject: string, name?: string, parent?: Version) =>
      create(id, subject, name, undefined, parent),
    async related(id: string) {
      const results = await Promise.all([
        accounts.where('enterpriseId', '==', id).get(),
        accounts.where('invitedEnterprises', 'array-contains', id).get(),
      ])
      return results.flatMap((result) =>
        result.docs.flatMap((doc) => {
          const org = mapGovernedAccount(doc.id, doc.data() as AccountDocument)
          return org?.kind === 'Organization' ? [org] : []
        }),
      )
    },
    saveAdmission(
      id: string,
      version: number,
      patch: AccountPatch,
      target: Version,
      source?: Version,
    ) {
      return runFirestoreTransaction(db, async (tx) => {
        if (source) {
          const destination = await read(target.id, tx)
          if (destination?.version !== target.version || destination.kind !== 'Enterprise')
            return false
        }
        const saved = await saveWith(tx, id, version, patch, source ?? target)
        if (saved && source) markAccountAccessChange(db, tx, target.id)
        return saved
      })
    },
    createEnterprise(
      id: string,
      subject: string,
      name: string | undefined,
      organizationId: string,
      version: number,
    ) {
      return create(id, subject, name, { id: organizationId, version })
    },
    async matchesCreation(id: string, subject: string, name?: string, organizationId?: string) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const recorded = await tx.get(receipts.doc(id))
          if (recorded.get('request') !== intent(subject, name, organizationId)) return false
          if (governedAccountKind(id) === 'Enterprise')
            return (await tx.get(accounts.doc(id))).exists
          return withFirestoreTransactionScope(db, tx, async (scope) =>
            Boolean(
              await currentOwnerLogin({ kind: 'Organization', id }, firestoreUsernames(scope)),
            ),
          )
        },
        { readOnly: true },
      )
    },
    memberships(subject: string, transaction?: Transaction) {
      const load = async (tx: Transaction) => {
        const { docs } = await tx.get(accounts.where('members', 'array-contains', subject))
        const direct = new Map<string, GovernedAccount>()
        for (const doc of docs) {
          const state = mapGovernedAccount(doc.id, doc.data() as AccountDocument)
          if (state) direct.set(doc.id, state)
        }
        const teamIds = [...direct.values()].flatMap((state) =>
          enterpriseMembershipTeams(state, subject).map((team) => team.id),
        )
        return membershipDirectory(subject, direct, await linkedOrganizations(tx, teamIds))
      }
      return transaction ? load(transaction) : runFirestoreTransaction(db, load, { readOnly: true })
    },
    removeTeam(id: string, version: number, teamId: string, teams: Array<Team>) {
      return runFirestoreTransaction(db, async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version || !canAdvanceVersion(version)) return false
        const links = await transaction.get(
          accounts.where('linkedTeams', 'array-contains', teamId).limit(1),
        )
        if (!links.empty) return false
        if (
          !validTeamRoster(id, teams) ||
          !(await invalidateTeamAccess(transaction, current, teams))
        )
          return false
        transaction.update(accounts.doc(id), {
          teams: timestampTeams(current, teams),
          version: version + 1,
        })
        markAccountAccessChange(db, transaction, id)
        return true
      })
    },
    replace(id: string, version: number, facts: OwnershipFacts, userToVerify?: string) {
      return runFirestoreTransaction(db, async (transaction) => {
        const current = await read(id, transaction)
        if (
          !current ||
          current.version !== version ||
          !preservesOwner(facts) ||
          !canAdvanceVersion(version)
        )
          return false
        if (userToVerify && !(await transaction.get(users.doc(userToVerify))).exists) return false
        const teams = retainedTeams(current, facts.members)
        if (!(await invalidateTeamAccess(transaction, current, teams))) return false
        transaction.update(accounts.doc(id), {
          ...retainedApprovals(current, facts),
          ...retainedPublicMembers(current, facts.members),
          members: facts.members,
          directOwners: facts.directOwners,
          ...(teams && { teams: timestampTeams(current, teams) }),
          version: version + 1,
        })
        markAccountAccessChange(db, transaction, id)
        const changedMembers = changedIds(new Set(current.members), new Set(facts.members))
        const changedOwners = changedIds(new Set(current.directOwners), new Set(facts.directOwners))
        for (const subject of new Set([...changedMembers, ...changedOwners]))
          markAccountAccessChange(db, transaction, subject)
        return true
      })
    },
  }
}

/** Standalone account operations own their consistency boundary and accept no native handles. */
export function firestoreOwnership(db: Firestore) {
  const store = ownershipDocuments(db)
  return {
    async organizationDates(id: string) {
      const doc = await db.collection('accounts').doc(id).get()
      if (!doc.exists || !doc.createTime || !doc.updateTime) return
      const account = mapGovernedAccount(id, doc.data() as AccountDocument)
      if (account?.kind !== 'Organization') return
      // An organization is removed on deletion. There is no archived organization state.
      return {
        default_repository_permission: account.repositoryBasePermission ?? ('read' as const),
        created_at: doc.createTime.toDate().toISOString(),
        updated_at: doc.updateTime.toDate().toISOString(),
        archived_at: null,
      }
    },
    read: (id: string) => store.read(id),
    readEffective: (id: string) => store.readEffective(id),
    memberships: (subject: string) => store.memberships(subject),
    async membershipSummaries(subject: string) {
      return (await store.memberships(subject)).map(({ id, name }) => ({ id, name }))
    },
    related: store.related.bind(store),
    saveAdmission: store.saveAdmission.bind(store),
    save: store.save,
    create: store.create,
    createEnterprise: store.createEnterprise.bind(store),
    matchesCreation: store.matchesCreation.bind(store),
    removeTeam: store.removeTeam.bind(store),
    replace: store.replace.bind(store),
  }
}

/** Bind only operations that can join a caller's attempt. No method opens a transaction.
 * Resolve the handle at the time of use so an escaped callback cannot reuse an expired attempt. */
export function ownershipInScope(scope: TransactionScope) {
  const store = ownershipDocuments(firestoreTransaction(scope).db)
  const tx = () => firestoreTransaction(scope).transaction
  return {
    read: (id: string) => store.read(id, tx()),
    readEffective: (id: string) => store.readEffective(id, tx()),
    readMany: (ids: ReadonlyArray<string>) => store.readMany(ids, tx()),
    memberships: (subject: string) => store.memberships(subject, tx()),
    save: (id: string, expected: number, patch: AccountPatch) =>
      store.saveWith(tx(), id, expected, patch),
  }
}

export async function accountUserExists(scope: TransactionScope, subject: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return (await transaction.get(db.collection('users').doc(subject))).exists
}

export async function matchesResourceOwnerSnapshot(
  scope: TransactionScope,
  ownerId: string,
  version?: number,
): Promise<boolean> {
  if (version === undefined) return accountUserExists(scope, ownerId)
  return (await ownershipInScope(scope).read(ownerId))?.version === version
}

export function publishAccountAccessChange(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  markAccountAccessChange(db, transaction, ownerId)
}

/** Bind dependency checks and deletion to the same attempt as the versioned roster. */
export function accountRemovalStore(scope: TransactionScope, id: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const accounts = db.collection('accounts')
  return {
    read: () => ownershipInScope(scope).readEffective(id),
    async hasChildren() {
      return (
        !(await transaction.get(accounts.where('enterpriseId', '==', id).limit(1))).empty ||
        !(
          await transaction.get(accounts.where('invitedEnterprises', 'array-contains', id).limit(1))
        ).empty
      )
    },
    remove(members: ReadonlyArray<string>) {
      transaction.delete(accounts.doc(id))
      transaction.delete(db.collection('workspaceAccessChanges').doc(id))
      for (const member of members) markAccountAccessChange(db, transaction, member)
    },
  }
}
