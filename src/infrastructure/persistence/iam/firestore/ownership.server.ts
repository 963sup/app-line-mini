import { firestoreSlugs, prepareInitialSlug } from './slug.server.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { canAdvanceVersion } from '../../../../core/resource/version.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import {
  canEstablishEnterprise,
  effectiveMembership,
  enterpriseMembershipTeams,
  governanceCreationKind,
  governedAccountKind,
  initialGovernance,
  permitsGovernancePatch,
  preservesOwner,
  repositoryTeamIncarnations,
} from '../../../../contexts/iam/contracts/persistence.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { markAccountAccessChange } from './mark-account-access-change.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  GovernanceState,
  GovernedAccount,
  Organization,
  OwnershipFacts,
  Team,
} from '../../../../contexts/iam/contracts/persistence.ts'

/** Physical document shape; the namespace determines the source model. */
type AccountDocument = GovernanceState &
  Pick<
    Organization,
    'enterpriseId' | 'enterpriseAffiliationVersion' | 'linkedTeams' | 'repositoryBasePermission'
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
  const governance = {
    ...(data.visible === true && { visible: true }),
    version,
    members,
    directOwners,
    ...(name !== undefined && { name }),
    ...(teams !== undefined && { teams }),
  }
  if (kind === 'Enterprise') return { ...governance, kind, id }
  const { enterpriseId, enterpriseAffiliationVersion, linkedTeams, repositoryBasePermission } = data
  return {
    ...governance,
    kind,
    id,
    ...(enterpriseId !== undefined && { enterpriseId }),
    ...(enterpriseAffiliationVersion !== undefined && { enterpriseAffiliationVersion }),
    ...(linkedTeams !== undefined && { linkedTeams }),
    ...(repositoryBasePermission !== undefined && { repositoryBasePermission }),
  }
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

  function changedIds(before: Set<string>, after: Set<string>) {
    const ids = new Set([...before, ...after])
    for (const id of before) if (after.has(id)) ids.delete(id)
    return ids
  }

  // Version-only consumers must reject a previously authorized operation after a team edit.
  async function invalidateTeamAccess(
    tx: Transaction,
    current: GovernedAccount,
    teams?: Array<Team>,
  ) {
    if (!teams) return true
    const previous = new Map(current.teams?.map((team) => [team.id, team]))
    const changed = []
    const affected = new Set<string>()
    let hierarchyChanged = false
    for (const team of teams) {
      const prior = previous.get(team.id)
      previous.delete(team.id)
      if (prior?.parentTeamId !== team.parentTeamId || prior?.incarnation !== team.incarnation)
        hierarchyChanged = true
      const before = new Set(prior?.members)
      const delta = changedIds(before, new Set(team.members))
      if (delta.size) changed.push(team.id)
      for (const uid of delta) affected.add(uid)
    }
    for (const removed of previous.values()) {
      changed.push(removed.id)
      for (const uid of removed.members) affected.add(uid)
    }
    // A reparent can change a descendant's grants with no roster delta.
    if (current.kind === 'Organization' && (hierarchyChanged || previous.size)) {
      const next = { ...current, teams }
      for (const uid of new Set(teams.flatMap((team) => team.members))) {
        if (affected.has(uid)) continue
        const before = repositoryTeamIncarnations(current.id, uid, current)
        const after = repositoryTeamIncarnations(current.id, uid, next)
        if (
          before.size !== after.size ||
          [...before].some(([id, version]) => after.get(id) !== version)
        )
          affected.add(uid)
      }
    }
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

  function create(id: string, subject: string, name?: string, organization?: Version) {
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
        transaction.update(organizationRef, {
          enterpriseId: id,
          enterpriseAffiliationVersion: current.version + 1,
          version: current.version + 1,
        })
        markAccountAccessChange(db, transaction, organization.id)
      }
      transaction.create(account, initialGovernance(subject, name))
      transaction.create(receipt, { request: intent(subject, name, organization?.id) })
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
              { id: uuid, generation: newTeam.incarnation ?? newTeam.id },
              newTeam.name,
              firestoreSlugs(scope),
            ),
          )
        : undefined
    if (!(await invalidateTeamAccess(transaction, current, patch.teams))) return false
    initialize?.()
    // Only an affiliation transition advances its generation; ordinary roster edits do not revoke delegation.
    const affiliation =
      Object.hasOwn(patch, 'enterpriseId') && patch.enterpriseId !== current.enterpriseId
        ? { enterpriseAffiliationVersion: version + 1 }
        : {}
    transaction.update(accounts.doc(id), { ...patch, ...affiliation, version: version + 1 })
    markAccountAccessChange(db, transaction, id)
    if (patch.linkedTeams && enterprise) {
      // A second link can change the visible teams without changing membership.
      const changed = changedIds(new Set(current.linkedTeams), new Set(patch.linkedTeams))
      for (const team of enterprise.teams ?? []) {
        if (changed.has(team.id) && team.ownerAccountId === enterprise.id)
          for (const uid of team.members) markAccountAccessChange(db, transaction, uid)
      }
    }
    if (
      patch.repositoryBasePermission !== undefined &&
      patch.repositoryBasePermission !== current.repositoryBasePermission
    )
      for (const member of effectiveMembership(current, enterprise).members)
        markAccountAccessChange(db, transaction, member)
    if (guard) markAccountAccessChange(db, transaction, guard.id)
    return true
  }

  return {
    read,
    readEffective,
    readMany: readEffectiveMany,
    save,
    saveWith,
    create: (id: string, subject: string, name?: string) => create(id, subject, name),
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
      return (await receipts.doc(id).get()).get('request') === intent(subject, name, organizationId)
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
        const visible = new Map(direct)
        for (const org of await linkedOrganizations(tx, teamIds)) {
          if (!org.enterpriseId || direct.has(org.id)) continue
          if (effectiveMembership(org, direct.get(org.enterpriseId)).members.includes(subject))
            visible.set(org.id, org)
        }
        return [...visible.values()]
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((current) => ({
            id: current.id,
            kind: current.kind,
            memberId: subject,
            enterpriseId: current.enterpriseId,
            name: current.name || current.id,
            ...(!direct.has(current.id) && { viaEnterpriseTeam: true }),
            canCreateEnterprise:
              current.kind === 'Organization' &&
              current.directOwners.includes(subject) &&
              !current.enterpriseId,
          }))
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
        if (!(await invalidateTeamAccess(transaction, current, teams))) return false
        transaction.update(accounts.doc(id), { teams, version: version + 1 })
        markAccountAccessChange(db, transaction, id)
        return true
      })
    },
    remove(
      id: string,
      version: number,
      hasOwnedResources: (scope: TransactionScope, ownerId: string) => Promise<boolean>,
    ) {
      return runFirestoreTransaction(db, async (transaction, scope) => {
        const current = await readEffective(id, transaction)
        if (!current || current.version !== version) return false
        const children = await transaction.get(accounts.where('enterpriseId', '==', id).limit(1))
        if (!children.empty || (await hasOwnedResources(scope, id))) return false
        transaction.delete(accounts.doc(id))
        transaction.delete(db.collection('workspaceAccessChanges').doc(id))
        for (const subject of current.members) markAccountAccessChange(db, transaction, subject)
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
        const teams = current.teams?.map((team) => ({
          ...team,
          members: team.members.filter((subject) => facts.members.includes(subject)),
        }))
        if (!(await invalidateTeamAccess(transaction, current, teams))) return false
        transaction.update(accounts.doc(id), {
          members: facts.members,
          directOwners: facts.directOwners,
          ...(teams && { teams }),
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
    read: (id: string) => store.read(id),
    readEffective: (id: string) => store.readEffective(id),
    memberships: (subject: string) => store.memberships(subject),
    save: store.save,
    create: store.create,
    createEnterprise: store.createEnterprise.bind(store),
    matchesCreation: store.matchesCreation.bind(store),
    removeTeam: store.removeTeam.bind(store),
    remove: store.remove.bind(store),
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
