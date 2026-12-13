import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { markAccountAccessChange } from './mark-account-access-change.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  canEstablishEnterprise,
  governedAccountKind,
  governanceCreationKind,
  initialGovernance,
  permitsGovernancePatch,
  preservesOwner,
  type GovernedAccount,
  type GovernanceState,
  type Organization,
  type OwnershipFacts,
  type TeamRecord,
} from '../../../../contexts/account/contracts/persistence.ts'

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
  const governance = { version, name, members, directOwners, teams }
  if (kind === 'Enterprise') return { ...governance, kind, id }
  const { enterpriseId, enterpriseAffiliationVersion, linkedTeams, repositoryBasePermission } = data
  return {
    ...governance,
    kind,
    id,
    enterpriseId,
    enterpriseAffiliationVersion,
    linkedTeams,
    repositoryBasePermission,
  }
}

export function firestoreOwnership(db: Firestore) {
  const accounts = db.collection('accounts')
  const receipts = db.collection('accountCreationReceipts')
  const users = db.collection('users')

  async function read(id: string, transaction?: Transaction) {
    const reference = accounts.doc(id)
    const snapshot = transaction ? await transaction.get(reference) : await reference.get()
    const data = snapshot.data() as AccountDocument | undefined
    return data && mapGovernedAccount(id, data)
  }

  function create(id: string, subject: string, name?: string, organization?: Version) {
    if (!governanceCreationKind(id, organization?.id)) return Promise.resolve(false)
    const account = accounts.doc(id)
    const receipt = receipts.doc(id)
    const organizationRef = organization && accounts.doc(organization.id)
    return runFirestoreTransaction(db, async (transaction) => {
      const [existing, recorded, user] = await transaction.getAll(
        account,
        receipt,
        users.doc(subject),
      )
      if (existing.exists || recorded.exists || !user.exists) return false
      if (organization && organizationRef) {
        const current = await read(organization.id, transaction)
        if (
          !current ||
          current.kind !== 'Organization' ||
          current.version !== organization.version ||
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
    if (!current || current.version !== version) return false
    if (!permitsGovernancePatch(current, patch)) return false
    if (guard && (await read(guard.id, transaction))?.version !== guard.version) return false
    // Only an affiliation transition advances its generation; ordinary roster edits do not revoke delegation.
    const affiliation =
      Object.hasOwn(patch, 'enterpriseId') && patch.enterpriseId !== current.enterpriseId
        ? { enterpriseAffiliationVersion: version + 1 }
        : {}
    transaction.update(accounts.doc(id), { ...patch, ...affiliation, version: version + 1 })
    markAccountAccessChange(db, transaction, id)
    if (
      patch.repositoryBasePermission !== undefined &&
      patch.repositoryBasePermission !== current.repositoryBasePermission
    )
      for (const member of current.members) markAccountAccessChange(db, transaction, member)
    if (patch.teams) {
      const previous = new Map(current.teams?.map((team) => [team.id, team.members]))
      for (const team of patch.teams) {
        const before = previous.get(team.id) ?? []
        for (const uid of new Set([...before, ...team.members]))
          if (before.includes(uid) !== team.members.includes(uid))
            markAccountAccessChange(db, transaction, uid)
      }
    }
    if (guard) markAccountAccessChange(db, transaction, guard.id)
    return true
  }

  return {
    read,
    async readMany(ids: readonly string[], transaction: Transaction) {
      if (!ids.length) return []
      const docs = await transaction.getAll(...ids.map((id) => accounts.doc(id)))
      return docs.flatMap((doc) => {
        const data = doc.data() as AccountDocument | undefined
        const facts = data && mapGovernedAccount(doc.id, data)
        return facts ? [{ id: doc.id, facts }] : []
      })
    },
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
    async userExists(transaction: Transaction, subject: string) {
      return (await transaction.get(users.doc(subject))).exists
    },
    /** Membership discovery can share the consumer's transaction snapshot. */
    async memberships(subject: string, transaction?: Transaction) {
      const query = accounts.where('members', 'array-contains', subject)
      const { docs } = transaction ? await transaction.get(query) : await query.get()
      return docs
        .sort((a, b) => a.id.localeCompare(b.id))
        .flatMap((doc) => {
          const current = mapGovernedAccount(doc.id, doc.data() as AccountDocument)
          if (!current) return []
          return [
            {
              id: current.id,
              kind: current.kind,
              memberId: subject,
              enterpriseId: current.enterpriseId,
              name: current.name || current.id,
              canCreateEnterprise:
                current.kind === 'Organization' &&
                current.directOwners.includes(subject) &&
                !current.enterpriseId,
            },
          ]
        })
    },
    removeTeam(id: string, version: number, teamId: string, teams: TeamRecord[]) {
      return runFirestoreTransaction(db, async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version) return false
        const links = await transaction.get(
          accounts.where('linkedTeams', 'array-contains', teamId).limit(1),
        )
        if (!links.empty) return false
        for (const uid of current.teams?.find((team) => team.id === teamId)?.members ?? [])
          markAccountAccessChange(db, transaction, uid)
        transaction.update(accounts.doc(id), { teams, version: version + 1 })
        markAccountAccessChange(db, transaction, id)
        return true
      })
    },
    remove(
      id: string,
      version: number,
      hasOwnedResources: (transaction: Transaction, ownerId: string) => Promise<boolean>,
    ) {
      return runFirestoreTransaction(db, async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version) return false
        const children = await transaction.get(accounts.where('enterpriseId', '==', id).limit(1))
        if (!children.empty || (await hasOwnedResources(transaction, id))) return false
        transaction.delete(accounts.doc(id))
        transaction.delete(db.collection('workspaceAccessChanges').doc(id))
        for (const subject of current.members) markAccountAccessChange(db, transaction, subject)
        return true
      })
    },
    replace(id: string, version: number, facts: OwnershipFacts, userToVerify?: string) {
      return runFirestoreTransaction(db, async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version || !preservesOwner(facts)) return false
        if (userToVerify && !(await transaction.get(users.doc(userToVerify))).exists) return false
        const teams = current.teams?.map((team) => ({
          ...team,
          members: team.members.filter((subject) => facts.members.includes(subject)),
        }))
        transaction.update(accounts.doc(id), {
          members: facts.members,
          directOwners: facts.directOwners,
          ...(teams && { teams }),
          version: version + 1,
        })
        markAccountAccessChange(db, transaction, id)
        const added = facts.members.filter((subject) => !current.members.includes(subject))
        const removed = current.members.filter((subject) => !facts.members.includes(subject))
        const changedOwners = [...new Set([...current.directOwners, ...facts.directOwners])].filter(
          (uid) => current.directOwners.includes(uid) !== facts.directOwners.includes(uid),
        )
        for (const subject of new Set([...added, ...removed, ...changedOwners]))
          markAccountAccessChange(db, transaction, subject)
        return true
      })
    },
  }
}
