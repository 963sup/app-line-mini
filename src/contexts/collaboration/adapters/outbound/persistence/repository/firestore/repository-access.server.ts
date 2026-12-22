import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { storedRepository } from './repository-main.server.ts'
import type { RepositoryProvider } from './repository-main.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { AccountOwnershipFacts } from '../../../../../../governance/contracts/organization-public.api.ts'
import {
  disclosedTeams,
  mayManageOwners,
  repositoryTeamIncarnations,
} from '../../../../../../governance/contracts/organization-persistence.api.ts'
import type { Firestore } from 'firebase-admin/firestore'
import {
  compareRepositoryNames,
  effectiveRepositoryPermission,
  repositoryTeamChange,
  repositoryTeamDirectory,
} from '../../../../../contracts/repository-persistence.api.ts'
import type { ManageRepositoryAccess } from '../../../../../contracts/repository-persistence.api.ts'

type AccountReader = (
  id: string,
  scope: TransactionScope,
) => Promise<AccountOwnershipFacts | undefined>
type BasePermissionWriter = (
  scope: TransactionScope,
  id: string,
  version: number,
  value: Parameters<ManageRepositoryAccess['setBase']>[1],
) => Promise<boolean>

export function firestoreRepositoryAccess(
  firestoreRepositories: RepositoryProvider,
  readAccountOwnership: AccountReader,
  setRepositoryBasePermission: BasePermissionWriter,
  db: Firestore,
  subject: string,
  organizationId: string,
): ManageRepositoryAccess {
  const repositories = firestoreRepositories(db)
  function readOrg() {
    return readFirestoreSnapshot(db, (scope) => readAccountOwnership(organizationId, scope))
  }
  return {
    async inspect(repositoryId) {
      return runFirestoreTransaction(
        db,
        async (tx, scope) => {
          const facts = await readAccountOwnership(organizationId, scope)
          if (!facts) return
          const collection = db.collection('repositories')
          const scoped = repositoryId ? await tx.get(collection.doc(repositoryId)) : undefined
          if (scoped) {
            const data = scoped.data()
            const record = data && storedRepository(data)
            if (
              record?.ownerId !== organizationId ||
              !effectiveRepositoryPermission(record, subject, facts).canManageAccess
            )
              return
          } else if (!mayManageOwners(subject, facts)) return
          const directory = repositoryTeamDirectory(organizationId, disclosedTeams(subject, facts))
          const documents = scoped
            ? [scoped]
            : (await tx.get(collection.where('ownerId', '==', organizationId))).docs
          return {
            version: facts.version,
            permission: facts.repositoryBasePermission ?? 'read',
            teams: directory.teams,
            repositories: documents
              .map((doc) => {
                const record = storedRepository(doc.data())
                const teamRoles = directory
                  .assignedTeams(record.teamReads)
                  .map(({ id, role }) => ({ id, role }))
                return {
                  id: doc.id,
                  name: record.name,
                  accessVersion: record.accessVersion,
                  teamRoles,
                }
              })
              .sort(compareRepositoryNames),
          }
        },
        { readOnly: true },
      )
    },
    async setBase(version, value) {
      return firestoreUnitOfWork(db).run(async (scope) => {
        const facts = await readAccountOwnership(organizationId, scope)
        if (!facts || facts.version !== version || !mayManageOwners(subject, facts)) return false
        return setRepositoryBasePermission(scope, organizationId, version, value)
      })
    },
    async teamRead(repositoryId, version, teamId, action, role, accessVersion) {
      const facts = await readOrg()
      if (!facts) return false
      const teams = disclosedTeams(subject, facts)
      const team = repositoryTeamChange(
        organizationId,
        teamId,
        version,
        { ...facts, teams },
        (uid) => repositoryTeamIncarnations(organizationId, uid, facts),
      )
      if (!team) return false
      // Read the local default at the same organization version rechecked by the grant transaction.
      const local = facts.teams?.find(
        (t) =>
          t.ownerAccountId === organizationId &&
          t.id === team.id &&
          t.incarnation === team.incarnation,
      )
      const defaultRole = local?.defaultRepositoryRole ?? 'read'
      if (
        action === 'grant' &&
        role === undefined &&
        defaultRole !== 'read' &&
        (!mayManageOwners(subject, facts) || accessVersion === undefined)
      )
        return false
      return repositories.changeTeamRead(
        organizationId,
        repositoryId,
        version,
        { id: team.id, incarnation: team.incarnation, role: role ?? defaultRole },
        action,
        accessVersion,
        team.affected,
        subject,
      )
    },
  }
}
