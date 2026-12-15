import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider } from './repository.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { AccountOwnershipFacts } from '../../../../contexts/account/contracts/index.ts'
import type { RepositoryDocument } from './repository.server.ts'
import {
  effectiveRepositoryPermission,
  repositoryTeamIncarnations,
  mayManageOwners,
} from '../../../../contexts/iam/contracts/persistence.ts'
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

import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { ManageRepositoryAccess } from '../../../../contexts/repository/contracts/persistence.ts'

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
    return runFirestoreTransaction(
      db,
      (tx) =>
        withFirestoreTransactionScope(db, tx, (scope) =>
          readAccountOwnership(organizationId, scope),
        ),
      { readOnly: true },
    )
  }
  return {
    async inspect(repositoryId) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const facts = await withFirestoreTransactionScope(db, tx, (scope) =>
            readAccountOwnership(organizationId, scope),
          )
          if (!facts) return
          const collection = db.collection('repositories')
          const scoped = repositoryId ? await tx.get(collection.doc(repositoryId)) : undefined
          if (scoped) {
            const record = scoped.data() as RepositoryDocument | undefined
            if (
              record?.ownerId !== organizationId ||
              !effectiveRepositoryPermission(record, subject, facts).canManageAccess
            )
              return
          } else if (!mayManageOwners(subject, facts)) return
          const teams = (facts.teams ?? []).filter((team) => team.ownerAccountId === organizationId)
          const incarnations = new Map(teams.map((team) => [team.id, team.incarnation ?? team.id]))
          const documents = scoped
            ? [scoped]
            : (await tx.get(collection.where('ownerId', '==', organizationId))).docs
          return {
            version: facts.version,
            permission: facts.repositoryBasePermission ?? 'read',
            teams: teams.map(({ id, name }) => ({ id, name })),
            repositories: documents
              .map((doc) => {
                const record = doc.data() as RepositoryDocument
                const teamRoles = (record.teamReads ?? []).filter(
                  (team) => incarnations.get(team.id) === team.incarnation,
                )
                return {
                  id: doc.id,
                  name: record.name,
                  accessVersion: record.accessVersion ?? 0,
                  teamRoles,
                  teamIds: teamRoles.map((team) => team.id),
                }
              })
              .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())),
          }
        },
        { readOnly: true },
      )
    },
    async setBase(version, value) {
      return runFirestoreTransaction(db, (tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const facts = await readAccountOwnership(organizationId, scope)
          if (!facts || facts.version !== version || !mayManageOwners(subject, facts)) return false
          return setRepositoryBasePermission(scope, organizationId, version, value)
        }),
      )
    },
    async teamRead(repositoryId, version, teamId, action, role, accessVersion) {
      const facts = await readOrg()
      const team = facts?.teams?.find(
        (entry) => entry.id === teamId && entry.ownerAccountId === organizationId,
      )
      return Boolean(
        team &&
        facts?.version === version &&
        (await repositories.changeTeamRead(
          organizationId,
          repositoryId,
          version,
          { id: team.id, incarnation: team.incarnation ?? team.id, role: role ?? 'read' },
          action,
          accessVersion,
          // Use the same inheritance, cycle and incarnation rules as the protected read.
          facts.members.filter(
            (uid) =>
              repositoryTeamIncarnations(organizationId, uid, facts).get(teamId) ===
              (team.incarnation ?? team.id),
          ),
          subject,
        )),
      )
    },
  }
}
