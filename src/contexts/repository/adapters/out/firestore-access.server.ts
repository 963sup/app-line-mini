import type { Firestore } from 'firebase-admin/firestore'
import { firestoreOwnership } from '../../../account/composition/persistence.server.ts'
import { mayManageOwners } from '../../../iam/composition/account-access.server.ts'
import type { Port } from '../../application/ports/out/manage-access.ts'
import { firestoreRepositories } from './firestore-repository.server.ts'

export function firestoreRepositoryAccess(
  db: Firestore,
  subject: string,
  organizationId: string,
): Port {
  const organizations = firestoreOwnership(db)
  const repositories = firestoreRepositories(db)
  async function managedOrg() {
    const facts = await organizations.read(organizationId)
    return facts && mayManageOwners(subject, facts) ? facts : undefined
  }
  return {
    async inspect(repositoryId) {
      const facts = await managedOrg()
      if (
        !facts ||
        (repositoryId && (await repositories.read(repositoryId))?.ownerId !== organizationId)
      )
        return undefined
      const teams = (facts.teams ?? []).filter((team) => team.ownerAccountId === organizationId)
      const incarnations = new Map(teams.map((team) => [team.id, team.incarnation ?? team.id]))
      const current = repositoryId ? [] : await repositories.list(organizationId, subject)
      return {
        version: facts.version,
        permission: facts.repositoryBasePermission ?? 'read',
        teams: teams.map(({ id, name }) => ({ id, name })),
        repositories: await Promise.all(
          current.map(async (repository) => ({
            ...repository,
            teamIds: ((await repositories.read(repository.id))?.teamReads ?? [])
              .filter((team) => incarnations.get(team.id) === team.incarnation)
              .map((team) => team.id),
          })),
        ),
      }
    },
    async setBase(version, value) {
      const facts = await managedOrg()
      return (
        facts?.version === version &&
        organizations.save(organizationId, version, { repositoryBasePermission: value })
      )
    },
    async teamRead(repositoryId, version, teamId, action) {
      const facts = await managedOrg()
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
          { id: team.id, incarnation: team.incarnation ?? team.id },
          action,
        )),
      )
    },
  }
}
