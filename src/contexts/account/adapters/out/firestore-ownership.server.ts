import { markWorkspaceAccessChange } from './mark-workspace-access-change.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TeamRecord, TeamStructure } from '../../application/ports/out/manage-teams.ts'
import { preservesOwner, type OwnershipFacts } from '../../domain/ownership.ts'

type Account = TeamStructure &
  OwnershipFacts & {
    version: number
    name?: string
    repositoryBasePermission?: 'none' | 'read'
  }

type AccountPatch = Partial<Omit<Account, 'version'>>
type Version = { id: string; version: number }
const intent = (subject: string, name?: string, organizationId?: string) =>
  JSON.stringify([subject, name ?? null, organizationId ?? null])

export function firestoreOwnership(db: Firestore) {
  const accounts = db.collection('accounts')
  const receipts = db.collection('accountCreationReceipts')
  const users = db.collection('users')

  async function read(id: string, transaction?: Transaction) {
    const reference = accounts.doc(id)
    const snapshot = transaction ? await transaction.get(reference) : await reference.get()
    return snapshot.data() as Account | undefined
  }

  function initialAccount(subject: string, name?: string): Account {
    return {
      version: 1,
      members: [subject],
      directOwners: [subject],
      ...(name !== undefined && { name }),
    }
  }

  function create(id: string, subject: string, name?: string, organization?: Version) {
    const account = accounts.doc(id)
    const receipt = receipts.doc(id)
    const organizationRef = organization && accounts.doc(organization.id)
    return db.runTransaction(async (transaction) => {
      const [existing, recorded, user] = await transaction.getAll(
        account,
        receipt,
        users.doc(subject),
      )
      if (existing.exists || recorded.exists || !user.exists) return false
      if (organization && organizationRef) {
        const current = await read(organization.id, transaction)
        if (!current || current.version !== organization.version || current.enterpriseId)
          return false
        transaction.update(organizationRef, { enterpriseId: id, version: current.version + 1 })
        markWorkspaceAccessChange(db, transaction, organization.id)
      }
      transaction.create(account, initialAccount(subject, name))
      transaction.create(receipt, { request: intent(subject, name, organization?.id) })
      markWorkspaceAccessChange(db, transaction, subject)
      return true
    })
  }

  function save(id: string, version: number, patch: AccountPatch, guard?: Version) {
    return db.runTransaction(async (transaction) => {
      const current = await read(id, transaction)
      if (!current || current.version !== version) return false
      if (guard && (await read(guard.id, transaction))?.version !== guard.version) return false
      transaction.update(accounts.doc(id), { ...patch, version: version + 1 })
      markWorkspaceAccessChange(db, transaction, id)
      return true
    })
  }

  return {
    read,
    save,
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
    async memberships(subject: string) {
      const { docs } = await accounts.where('members', 'array-contains', subject).get()
      return docs
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((doc) => {
          const current = doc.data() as Account
          return {
            id: doc.id,
            memberId: subject,
            name: current.name || doc.id,
            canCreateEnterprise:
              doc.id.startsWith('organization:') &&
              current.directOwners.includes(subject) &&
              !current.enterpriseId,
          }
        })
    },
    removeTeam(id: string, version: number, teamId: string, teams: TeamRecord[]) {
      return db.runTransaction(async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version) return false
        const links = await transaction.get(
          accounts.where('linkedTeams', 'array-contains', teamId).limit(1),
        )
        if (!links.empty) return false
        transaction.update(accounts.doc(id), { teams, version: version + 1 })
        markWorkspaceAccessChange(db, transaction, id)
        return true
      })
    },
    remove(id: string, version: number) {
      return db.runTransaction(async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version) return false
        const dependencies = [
          accounts.where('enterpriseId', '==', id),
          db.collection('repositories').where('ownerId', '==', id),
          db.collection('projects').where('ownerId', '==', id),
        ]
        for (const query of dependencies)
          if (!(await transaction.get(query.limit(1))).empty) return false
        transaction.delete(accounts.doc(id))
        transaction.delete(db.collection('workspaceAccessChanges').doc(id))
        for (const subject of current.members) markWorkspaceAccessChange(db, transaction, subject)
        return true
      })
    },
    replace(id: string, version: number, facts: OwnershipFacts, userToVerify?: string) {
      return db.runTransaction(async (transaction) => {
        const current = await read(id, transaction)
        if (!current || current.version !== version || !preservesOwner(facts)) return false
        if (userToVerify && !(await transaction.get(users.doc(userToVerify))).exists) return false
        const teams = current.teams?.map((team) => ({
          ...team,
          members: team.members.filter((subject) => facts.members.includes(subject)),
        }))
        transaction.update(accounts.doc(id), {
          ...facts,
          ...(teams && { teams }),
          version: version + 1,
        })
        markWorkspaceAccessChange(db, transaction, id)
        const added = facts.members.filter((subject) => !current.members.includes(subject))
        const removed = current.members.filter((subject) => !facts.members.includes(subject))
        for (const subject of [...added, ...removed])
          markWorkspaceAccessChange(db, transaction, subject)
        return true
      })
    },
  }
}
