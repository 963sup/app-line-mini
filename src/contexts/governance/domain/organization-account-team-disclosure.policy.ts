import { mayManageOwners } from './organization-ownership.policy.ts'
import type { RepositoryLink } from './organization-structure-repository-links.policy.ts'
import type { Team } from './organization-account-team.entity.ts'

/** Never infer team disclosure from repository admin rights. */
export function disclosedTeams<T extends Pick<Team, 'ownerAccountId' | 'members' | 'visible'>>(
  subject: string,
  account?: {
    id: string
    members: Array<string>
    directOwners: Array<string>
    teams?: Array<T>
    repositoryLinks?: Array<RepositoryLink>
  },
) {
  if (!account?.members.includes(subject)) return []
  const owner = mayManageOwners(subject, account)
  const linked =
    account.repositoryLinks?.filter(
      (link) =>
        link.grantScope === account.id && (link.visible || link.members.includes(subject) || owner),
    ) ?? []
  return [
    ...linked,
    ...(account.teams?.filter(
      (team) =>
        team.ownerAccountId === account.id &&
        (team.visible === true || team.members.includes(subject) || owner),
    ) ?? []),
  ]
}
